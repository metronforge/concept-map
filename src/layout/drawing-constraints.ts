import type { Constraint, ConstraintVerdict } from "./problem.js";
import type { DrawingFacts } from "./route-facts.js";
import type { Policy, Reason } from "./drawing-policy.js";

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

/** Both passes screen the same paths. Only the raw pass enforces geometry. */
export function annotationPolicy(policy: Policy): Policy {
  return {
    ...policy,
    crossingConstraint: policy.constraint,
    constraint: constraintRule(refinementDeferred),
  };
}

export function brokenConstraints(
  facts: DrawingFacts,
  { constraint }: Pick<Policy, "constraint">,
) {
  return facts.constraints.filter(
    ({ verdict }) => verdict.strength === "required" && constraint?.(verdict),
  );
}

/** A repair releases only the crossing bound of the reference it repairs. */
export function screenCrossings(
  candidate: DrawingFacts,
  references: readonly DrawingFacts[],
  policy: Policy,
  reasons: Reason[],
) {
  let rejected: DrawingFacts[] | undefined;
  let held: Set<string> | undefined;
  const constraint = policy.crossingConstraint ?? policy.constraint;
  for (const ref of references) {
    if (!(candidate.crossings! > ref.crossings!)) continue;
    held ??= new Set(
      candidate.constraints.flatMap(({ id, verdict }) =>
        verdict.holds === true && verdict.strength === "required" ? [id] : [],
      ),
    );
    const ids = [...(policy.crossingRepairs?.(ref) ?? [])];
    for (const { id } of brokenConstraints(ref, { constraint }))
      if (held.has(id)) ids.push(id);
    if (ids.length) reasons.push({ rule: "exempt", ids });
    else (rejected ??= []).push(ref);
  }
  if (rejected) reasons.push({ rule: "crossings", ids: ["crossings"] });
  return rejected;
}

/** Prefer fewer hard defects for stated preferences before comparing crossings. */
export function screenedCrossings(
  candidate: DrawingFacts,
  references: readonly [DrawingFacts, ...DrawingFacts[]],
  policy: Policy,
  reasons: Reason[],
) {
  const order = policy.hard
    ? policy.hard(candidate) -
      policy.hard(policy.hardReference ?? references[0])
    : 0;
  if (order > 0) reasons.push({ rule: "hard", ids: ["hard"] });
  return policy.crossings && order === 0
    ? screenCrossings(candidate, references, policy, reasons)
    : undefined;
}
