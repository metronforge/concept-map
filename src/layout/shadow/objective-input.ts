import type { Constraint, LayoutProblem } from "../problem.js";
import type { ShadowStorage } from "./work.js";

export type ObjectiveInput = Pick<LayoutProblem, "edges" | "constraints">;

/** Own only the data the existing objective policy reads, without retaining
 * another mathematical model or borrowing mutable application aliases. */
export function snapshotObjectiveInput(
  problem: LayoutProblem,
  storage: ShadowStorage,
): ObjectiveInput {
  storage.reserve(4 * problem.edges.length + problem.constraints.length + 2);
  const edges = problem.edges.map(({ id, from, to }) =>
    Object.freeze({ id, from, to }),
  );
  const constraints: Constraint[] = [];
  for (const entry of problem.constraints) {
    const captured = objectiveConstraint(entry, storage);
    if (captured) constraints.push(captured);
  }
  return Object.freeze({
    edges: Object.freeze(edges),
    constraints: Object.freeze(constraints),
  });
}

function objectiveConstraint(
  entry: Constraint,
  storage: ShadowStorage,
): Constraint | undefined {
  if (entry.kind === "free") {
    storage.reserve(4);
    return Object.freeze({ ...entry });
  }
  if (entry.kind === "mainPath") {
    storage.reserve(4 + entry.edges.length);
    return Object.freeze({ ...entry, edges: Object.freeze([...entry.edges]) });
  }
  if (entry.kind === "pin" && entry.strength === "preferred") {
    storage.reserve(6);
    return Object.freeze({
      ...entry,
      position: Object.freeze([...entry.position] as [number, number]),
    });
  }
}
