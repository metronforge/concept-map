import { one, zero, type Rational } from "../relations/rational.js";
import { allocation, useBudget } from "./affine-account.js";
import type { Budget } from "./budget.js";
import type { AffineWitness } from "./affine-feasibility.js";
import { withAffineProgram } from "./affine-program.js";
import {
  requireAffineView,
  type WeightedOccurrence,
} from "./affine-reduction.js";
import { liftWeights, ownTerms } from "./affine-support.js";

/** Compare the two rational extrema. Fixedness requires a proof in both directions. */
export function classifyByBounds(witness: AffineWitness, axis: number) {
  const { view } = witness;
  const { budget } = requireAffineView(view);
  return withAffineProgram(budget, view, (op, solve) => {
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
    const lowerTerms = liftWeights(view, op, minimum.weights, (i) =>
      i === axis ? op.negate(one) : zero,
    );
    const upperTerms = liftWeights(view, op, maximum.weights, (i) =>
      i === axis ? one : zero,
    );
    return ownBounds(budget, value, lowerTerms, upperTerms);
  });
}

function ownBounds(
  budget: Budget,
  value: Rational,
  lowerTerms: readonly WeightedOccurrence[],
  upperTerms: readonly WeightedOccurrence[],
) {
  useBudget(budget.checkpoint());
  const retained = allocation(
    budget,
    2n * BigInt(lowerTerms.length + upperTerms.length) + 1n,
  );
  return {
    kind: "bounded-fixed-candidate" as const,
    value,
    lower: ownTerms(lowerTerms),
    upper: ownTerms(upperTerms),
    release: () => {
      retained.release();
    },
  };
}
