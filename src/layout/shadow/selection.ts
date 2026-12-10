import { correspondsSelection } from "../difference/correspondence-selection.js";
import { statedHints } from "../hints.js";
import {
  requireBudget,
  type Budget,
  type StorageLease,
} from "../math/budget.js";
import { createScope, type Scope } from "../math/scope.js";
import type { StatedHint } from "../types.js";
import {
  requireCompiledSource,
  sourceOccurrence,
  type CompiledSource,
} from "./compile.js";
import type { MeasuredPlacement } from "./request.js";
import { hintRows, rowCount } from "./rows.js";
import { sourceOfMeasurement } from "./snapshot.js";
import { admit } from "./work.js";

export type PreparedSelection = Readonly<{
  path: string;
  kind: StatedHint["kind"];
}> &
  (
    | Readonly<{ scope: Scope; reason?: never }>
    | Readonly<{
        scope?: never;
        reason: "unsupported" | "unresolved" | "application-policy";
      }>
  );

interface SelectionPredicates {
  readonly entries: readonly PreparedSelection[];
  readonly release: () => void;
}

function prepare(
  compilation: CompiledSource,
  budget: Budget,
  hint: StatedHint,
  index: number,
  leaseOwners: StorageLease[],
): PreparedSelection {
  const { path, kind } = hint;
  if (kind === "pin")
    return Object.freeze({ path, kind, reason: "application-policy" });
  if (kind === "free" || kind === "side")
    return Object.freeze({ path, kind, reason: "unsupported" });
  let lease: StorageLease | undefined;
  try {
    const width = compilation.model.space.coordinates.length;
    const slots = rowCount(hint) * (2 * width + 7) + width + 6;
    admit(() => budget.charge({ work: slots }));
    lease = admit(() => budget.allocate(slots));
    const scope = selectionScope(compilation, hint);
    if (!correspondsSelection(compilation, scope, index, budget))
      return Object.freeze({ path, kind, reason: "unsupported" });
    leaseOwners.push(lease);
    lease = undefined;
    return Object.freeze({ path, kind, scope });
  } catch {
    return Object.freeze({ path, kind, reason: "unresolved" });
  } finally {
    lease?.release();
  }
}

function selectionScope(compilation: CompiledSource, hint: StatedHint): Scope {
  const source = sourceOfMeasurement(compilation.measurement);
  const sizes = new Map(
    compilation.measurement.nodes.map(({ id, attachment }) => [id, attachment]),
  );
  const indices = new Map(
    compilation.model.space.coordinates.map(({ id }, i) => [id, i]),
  );
  const occurrences = hintRows(source, hint, sizes).map((row, i) =>
    sourceOccurrence(hint.path, row, i, indices),
  );
  return createScope(compilation.model, compilation.scope.domain, undefined, {
    occurrences,
    formula: {
      kind: "and",
      children: occurrences.map(({ id }) => ({ kind: "atom", occurrence: id })),
    },
  });
}

/** Prepare issued selections without opening trials or adding mandatory rows. */
export function prepareSelectionPredicates(
  compilation: CompiledSource,
  budget: Budget,
): SelectionPredicates {
  requireCompiledSource(compilation);
  requireBudget(budget);
  const source = sourceOfMeasurement(compilation.measurement);
  const slots = 1 + 6 * (source.layout?.hints.length ?? 0);
  admit(() => budget.charge({ work: slots }));
  const root = admit(() => budget.allocate(slots));
  const owners: StorageLease[] = [root];
  const release = () => {
    for (const lease of owners) lease.release();
    owners.length = 0;
  };
  try {
    const entries = statedHints(source).flatMap((hint, index) =>
      hint.strength === "preferred"
        ? [prepare(compilation, budget, hint, index, owners)]
        : [],
    );
    const live = root.hold(Object.freeze(entries));
    return Object.freeze({
      get entries() {
        return live() ?? [];
      },
      release,
    });
  } catch (error) {
    release();
    throw error;
  }
}

export function selectionOwner(
  request: Pick<MeasuredPlacement, "compiled" | "budget" | "release">,
) {
  let prepared:
    ReturnType<typeof prepareSelectionPredicates> | null | undefined;
  return {
    selections() {
      if (request.budget.snapshot().closed) return undefined;
      if (!request.compiled.preferred.length) return [];
      if (prepared === undefined) {
        try {
          prepared = prepareSelectionPredicates(
            request.compiled,
            request.budget,
          );
        } catch {
          prepared = null;
        }
      }
      return prepared?.entries;
    },
    release() {
      prepared?.release();
      request.release();
    },
  };
}
