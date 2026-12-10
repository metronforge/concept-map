import { originalHintPath } from "./hint-path.js";
import type { Budget } from "../math/budget.js";
import {
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import { sourceOfMeasurement } from "../shadow/snapshot.js";
import { admit } from "../shadow/work.js";
import { correspondsApplication } from "./correspondence-application.js";
import { correspondsLaneTail } from "./correspondence-lanes.js";
import { correspondsFrame } from "./correspondence-frame.js";
import {
  matchesSourceRow,
  sourceHintRows,
} from "./correspondence-predicate.js";
import type { Axis, Hint, Size } from "./source-row.js";

const scaled = (value: number) => BigInt(value * 64);

function correspondsGroup(
  group: CompiledSource["model"]["ledger"]["groups"][number] | undefined,
  hint: Hint,
  path: string,
  size: Size,
  rank: Axis,
  ids: readonly string[],
  budget: Budget,
) {
  const rows =
    hint.strength === "required" ? sourceHintRows(hint, size, rank) : undefined;
  if (
    !rows ||
    path !== group?.id ||
    group.formula.kind !== "and" ||
    group.formula.children.length !== rows.length
  )
    return false;
  admit(() => budget.charge({ work: rows.length * (1 + 2 * ids.length) }));
  return group.formula.children.every(
    (child, j) =>
      child.kind === "atom" &&
      matchesSourceRow(child.occurrence, rows[j]!, ids, path, j),
  );
}

function exactShape(
  source: ReturnType<typeof sourceOfMeasurement>,
  groups: number,
  hints: number,
) {
  return (
    !Object.keys(source.edges).length &&
    !Object.keys(source.lanes).length &&
    groups === hints
  );
}

function requiredCoordinateHint(hint: Hint, budget: Budget) {
  admit(() => budget.charge({ work: 1 }));
  return (
    hint.strength === "required" && hint.kind !== "free" && hint.kind !== "side"
  );
}

function correspondsToHints(
  compilation: CompiledSource,
  budget: Budget,
  requiredOnly: boolean,
): boolean {
  requireCompiledSource(compilation);
  const source = sourceOfMeasurement(compilation.measurement);
  const hints = source.layout?.hints ?? [];
  const ids = compilation.measurement.nodes.map(({ id }) => id);
  const { groups } = compilation.model.ledger;
  if (!correspondsFrame(compilation, source, ids)) return false;
  if (!requiredOnly && !exactShape(source, groups.length, hints.length))
    return false;
  const size: Size = (id, axis) =>
    scaled(compilation.measurement.nodes[ids.indexOf(id)]!.attachment[axis]);
  const rank = source.direction === "right" ? 0 : 1;
  let position = 0;
  for (const [i, hint] of hints.entries()) {
    if (requiredOnly && !requiredCoordinateHint(hint, budget)) continue;
    if (
      !correspondsGroup(
        groups[position++],
        hint,
        originalHintPath(source, i),
        size,
        rank,
        ids,
        budget,
      )
    )
      return false;
  }
  return correspondsLaneTail(source, compilation, position, budget);
}

/** Independently replay the exact envelope, including its source shape. */
export function corresponds(
  compilation: CompiledSource,
  budget: Budget,
): boolean {
  return correspondsToHints(compilation, budget, false);
}

/** Check the mandatory coordinate predicates. Preferred hints and drawn
 * arrows supply no premises. Route compatibility remains a separate check. */
export function correspondsRequired(
  compilation: CompiledSource,
  budget: Budget,
): boolean {
  return (
    correspondsToHints(compilation, budget, true) &&
    correspondsApplication(compilation, budget)
  );
}
