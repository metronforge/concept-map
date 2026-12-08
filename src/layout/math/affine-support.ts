import { zero, type Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import { exactDot } from "./affine-lift.js";
import {
  requireAffineView,
  type AffineView,
  type WeightedOccurrence,
} from "./affine-reduction.js";

/** Add affine-equality support to lift the target row out of nullspace coordinates. */
export function liftWeights(
  view: AffineView,
  op: RationalOperations,
  weights: readonly Rational[],
  target: (axis: number) => Rational = () => zero,
): WeightedOccurrence[] {
  const { state } = requireAffineView(view);
  const residual = state.point.map((_, axis) =>
    view.inequalities.reduce(
      (sum, occurrence, i) =>
        op.add(
          sum,
          op.negate(
            op.multiply(weights[i]!, occurrence.row.coefficients[axis]!),
          ),
        ),
      target(axis),
    ),
  );
  const pairs = view.inequalities.map((occurrence, i) => ({
    occurrence,
    weight: weights[i]!,
  }));
  state.rows.forEach((row, j) =>
    pairs.push({
      occurrence: view.equalities[row.id]!,
      weight: exactDot(op, residual, state.duals[j]!),
    }),
  );
  return pairs;
}

export function ownTerms(pairs: readonly WeightedOccurrence[]) {
  return Object.freeze(
    pairs.map(({ occurrence, weight }) =>
      Object.freeze({ occurrence, weight: Object.freeze({ ...weight }) }),
    ),
  );
}
