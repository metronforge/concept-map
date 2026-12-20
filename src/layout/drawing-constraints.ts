import type { Constraint, ConstraintVerdict } from "./problem.js";

// placeRelations applies required pins, stated ranks and relations after initial placement.
export const deferredToPlacement: readonly Constraint["kind"][] = [
  "pin",
  "sameRank",
  "relation",
  "align",
  "between",
  "equalSpacing",
];

// placeFree or the engine owns rank exclusion. Geometry cannot verify it.
export const drawingDeferred = ["free"] as const;

// Refinement moves only annotations. The raw screen and validateDrawing own geometry.
export const refinementDeferred = [
  ...drawingDeferred,
  ...deferredToPlacement,
  "side",
  "lanes",
] as const;

export function constraintRule(deferred: readonly Constraint["kind"][]) {
  return (c: ConstraintVerdict) => !c.holds && !deferred.includes(c.kind);
}
