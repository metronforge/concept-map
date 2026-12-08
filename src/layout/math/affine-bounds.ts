import { one, zero, type Rational } from "../relations/rational.js";
import { retain, useBudget, type ExecutionBudget } from "./affine-account.js";
import type { AffineWitness } from "./affine-feasibility.js";
import { withAffineProgram } from "./affine-program.js";
import type { BorrowedAffineView } from "./affine-view.js";
import type { WeightedOccurrence } from "./affine-reduction.js";
import { liftWeights, ownTerms } from "./affine-support.js";

/** Compare the two rational extrema. Fixedness requires a proof in both directions. */
export function classifyByBounds(
  input: BorrowedAffineView,
  witness: AffineWitness,
  axis: number,
) {
  const { budget, view } = input;
  return withAffineProgram(input, (op, solve) => {
    const direction = view.kernel.map((column) => column[axis]!);
    const minimum = solve(direction);
    if (minimum.status !== "optimal") return undefined;
    const maximum = solve(direction.map(op.negate));
    if (maximum.status !== "optimal") return undefined;
    const value = witness.point[axis]!;
    const lower = op.add(view.point[axis]!, minimum.value);
    const upper = op.add(view.point[axis]!, op.negate(maximum.value));
    if (
      lower.numerator !== upper.numerator ||
      lower.denominator !== upper.denominator
    )
      return undefined;
    if (
      lower.numerator !== value.numerator ||
      lower.denominator !== value.denominator ||
      !minimum.weights ||
      !maximum.weights
    )
      throw new Error("Inconsistent coordinate classification");
    const lowerTerms = liftWeights(input, op, minimum.weights, (i) =>
      i === axis ? op.negate(one) : zero,
    );
    const upperTerms = liftWeights(input, op, maximum.weights, (i) =>
      i === axis ? one : zero,
    );
    return ownBounds(budget, value, lowerTerms, upperTerms);
  });
}

function ownBounds(
  budget: ExecutionBudget,
  value: Rational,
  lowerTerms: readonly WeightedOccurrence[],
  upperTerms: readonly WeightedOccurrence[],
) {
  useBudget(() => budget.checkpoint());
  return retain(
    budget,
    2n * BigInt(lowerTerms.length + upperTerms.length) + 1n,
    (release) => ({
      kind: "bounded-fixed-candidate" as const,
      value,
      lower: ownTerms(lowerTerms),
      upper: ownTerms(upperTerms),
      release,
    }),
  );
}
