import { ResultRejectedError } from "./errors.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { Placer } from "./ports.js";
import type { Constraint, LayoutProblem } from "./problem.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";

export const statedFree = (c: Constraint) =>
  c.kind === "free" && c.origin === "stated";

export function rejectedFree(
  baseline: Extract<PlacementOutcome, { kind: "placed" }>,
  problem: LayoutProblem,
  placer: Placer,
  conflicts: readonly string[],
  { crossing }: CrossingRefusal,
): Extract<PlacementOutcome, { kind: "placed" }> {
  const hints = problem.constraints.filter(statedFree);
  const required = hints.find((hint) => hint.strength === "required");
  if (required)
    throw new ResultRejectedError({
      placer: placer.name,
      constraint: "free",
      message: crossing
        ? `${required.path}: free routing would add crossings`
        : `${required.path}: free routing failed for ${conflicts.join(", ")}`,
    });
  return {
    ...baseline,
    dropped: hints.flatMap((hint) =>
      hint.kind === "free" && hint.path
        ? [
            {
              ...hint,
              origin: "stated" as const,
              path: hint.path,
              reason: "unsupported" as const,
              conflicts,
              crossing,
              message: crossing && "free routing would add crossings",
            },
          ]
        : [],
    ),
  };
}
