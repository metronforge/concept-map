import { originalHintPath } from "./hint-path.js";
import type { Budget } from "../math/budget.js";
import type { LayoutProblem } from "../problem.js";
import type { CompiledSource } from "../shadow/compile.js";
import { sourceOfMeasurement } from "../shadow/snapshot.js";
import { admit } from "../shadow/work.js";

/** Ensure all required non-coordinate obligations remain represented after
 * source projection. Neither a route nor a rank decision is proved here. */
export function correspondsApplication(
  compiled: CompiledSource,
  budget: Budget,
) {
  const source = sourceOfMeasurement(compiled.measurement);
  let next = 0;
  for (const [index, hint] of (source.layout?.hints ?? []).entries()) {
    admit(() => budget.charge({ work: 1 }));
    if (
      hint.strength !== "required" ||
      (hint.kind !== "side" && hint.kind !== "free")
    )
      continue;
    const obligation = compiled.applications[next++];
    const { from, to } = source.edges[hint.edge]!;
    if (
      obligation?.kind !== hint.kind ||
      obligation.edge !== hint.edge ||
      obligation.path !== originalHintPath(source, index) ||
      obligation.from !== from ||
      obligation.to !== to ||
      (hint.kind === "side" &&
        (obligation.kind !== "side" ||
          obligation.end !== hint.end ||
          obligation.side !== hint.side))
    )
      return false;
  }
  return next === compiled.applications.length;
}

/** The live application's initial problem must carry those same obligations. */
export function appliesToProblem(
  compiled: CompiledSource,
  problem: LayoutProblem,
  budget: Budget,
) {
  let next = 0;
  for (const constraint of problem.constraints) {
    admit(() => budget.charge({ work: 1 }));
    if (
      constraint.origin !== "stated" ||
      constraint.strength !== "required" ||
      (constraint.kind !== "free" && constraint.kind !== "side")
    )
      continue;
    const obligation = compiled.applications[next++];
    if (
      obligation?.kind !== constraint.kind ||
      obligation.path !== constraint.path ||
      obligation.edge !== constraint.edge
    )
      return false;
    if (
      constraint.kind === "side" &&
      (obligation.kind !== "side" ||
        obligation.end !== constraint.end ||
        obligation.side !== constraint.side)
    )
      return false;
    admit(() => budget.charge({ work: problem.edges.length }));
    const edge = problem.edges.find(({ id }) => id === obligation.edge);
    if (edge?.from !== obligation.from || edge?.to !== obligation.to)
      return false;
  }
  return next === compiled.applications.length;
}
