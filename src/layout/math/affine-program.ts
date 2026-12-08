import { solveLp, type LpResult } from "../relations/exact-simplex.js";
import type { Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import {
  allocation,
  budgetedArithmetic,
  retain,
  useBudget,
} from "./affine-account.js";
import { exactDot } from "./affine-lift.js";
import { requireAffineView, type AffineView } from "./affine-reduction.js";

type Solve = (objective?: readonly Rational[]) => LpResult;

function projectedRows(view: AffineView, op: RationalOperations) {
  return Object.freeze(
    view.inequalities.map(({ row }) =>
      Object.freeze({
        cells: Object.freeze(
          view.kernel.map((column) =>
            Object.freeze(op.negate(exactDot(op, row.coefficients, column))),
          ),
        ),
        bound: Object.freeze(
          op.add(
            exactDot(op, row.coefficients, view.point),
            op.negate(row.bound),
          ),
        ),
      }),
    ),
  );
}

function projectionFor(view: AffineView, op: RationalOperations) {
  const { budget, projection } = requireAffineView(view);
  if (!projection.value) {
    const slots =
      BigInt(view.inequalities.length) * (BigInt(view.kernel.length) + 2n);
    projection.value = retain(budget, slots, (release) => {
      const rows = projectedRows(view, op);
      // A cancellation observer may have disposed this view while being polled.
      if (projection.disposed) useBudget(() => ({ kind: "closed" }));
      return { rows, release };
    });
  }
  return projection.value.rows;
}

/** Projection belongs to the issued view; tableaus remain operation-local. */
export function withAffineProgram<T>(
  view: AffineView,
  run: (op: RationalOperations, solve: Solve) => T,
): T {
  const { budget } = requireAffineView(view);
  const op = budgetedArithmetic(budget);
  const height = view.inequalities.length;
  const width = 2 * (view.kernel.length + height);
  useBudget(() => budget.checkDimension(height));
  useBudget(() => budget.checkDimension(width));
  const cells = BigInt(height + 1) * BigInt(width + 1);
  const rows = projectionFor(view, op);
  const lease = allocation(
    budget,
    6n * cells + 4n * BigInt(view.point.length + 1),
  );
  try {
    return run(op, (objective) => {
      // A second tableau also consumes allocation, even after the first dies.
      allocation(budget, 2n * cells).release();
      return solveLp(rows, view.kernel.length, objective, {
        op,
        dualWeights: objective !== undefined,
        checkpoint: (stage) => {
          useBudget(() => budget.charge({ work: 1 }));
          if (stage === "rebuild") allocation(budget, cells).release();
        },
      });
    });
  } finally {
    lease.release();
  }
}
