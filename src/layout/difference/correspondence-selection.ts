import { allocation, useBudget } from "../math/affine-account.js";
import type { Occurrence } from "../math/formula.js";
import { originalHintPath } from "./hint-path.js";
import type { Budget } from "../math/budget.js";
import { requireScope, type Scope } from "../math/scope.js";
import { exactTicks } from "../relations/space.js";
import {
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import { sourceOfMeasurement } from "../shadow/snapshot.js";
import { admit } from "../shadow/work.js";
import {
  matchesSourceRow,
  sourceHintRows,
} from "./correspondence-predicate.js";
import { correspondsFrame } from "./correspondence-frame.js";

/** Independently match the complete preferred group, in its source order. */
export function correspondsSelection(
  compilation: CompiledSource,
  scope: Scope,
  index: number,
  budget: Budget,
): boolean {
  requireCompiledSource(compilation);
  requireScope(scope);
  if (
    scope.model !== compilation.model ||
    scope.domain !== compilation.scope.domain ||
    scope.branch.kind !== "true" ||
    scope.selection.kind !== "and"
  )
    return false;
  const source = sourceOfMeasurement(compilation.measurement);
  const hint = source.layout?.hints[index];
  const path = originalHintPath(source, index);
  if (hint?.strength !== "preferred" || hint.kind === "pin") return false;
  const { nodes } = compilation.measurement;
  const ids = nodes.map(({ id }) => id);
  if (!correspondsFrame(compilation, source, ids)) return false;
  const rows = sourceHintRows(
    hint,
    (id, axis) => exactTicks(nodes[ids.indexOf(id)]!.attachment[axis])!,
    source.direction === "right" ? 0 : 1,
  );
  if (!rows || rows.length !== scope.selection.children.length) return false;
  admit(() => budget.charge({ work: rows.length * (1 + 2 * ids.length) }));
  return scope.selection.children.every(
    (child, i) =>
      child.kind === "atom" &&
      matchesSourceRow(child.occurrence, rows[i]!, ids, path, i),
  );
}

/** A cumulative scope can reindex occurrences, but cannot redefine a cited
 * authored row or replace its frozen provenance. */
export function correspondsSelectionPremise(
  compilation: CompiledSource,
  occurrence: Occurrence,
  path: string,
  budget: Budget,
): boolean {
  const source = sourceOfMeasurement(compilation.measurement);
  const hints = source.layout?.hints ?? [];
  useBudget(() => budget.charge({ work: hints.length }));
  const index = hints.findIndex((_, i) => originalHintPath(source, i) === path);
  const hint = hints[index];
  if (!hint || hint.strength !== "preferred" || hint.kind === "pin")
    return false;
  const { nodes } = compilation.measurement;
  const count = "nodes" in hint ? hint.nodes.length : 3;
  const work = (1 + count) * (1 + count + nodes.length);
  useBudget(() => budget.charge({ work }));
  const lease = allocation(budget, BigInt(work));
  try {
    const ids = nodes.map(({ id }) => id);
    const rows = sourceHintRows(
      hint,
      (id, axis) => exactTicks(nodes[ids.indexOf(id)]!.attachment[axis])!,
      source.direction === "right" ? 0 : 1,
    );
    return (
      rows?.some((row, i) =>
        matchesSourceRow(occurrence, row, ids, path, i, false),
      ) ?? false
    );
  } finally {
    lease.release();
  }
}
