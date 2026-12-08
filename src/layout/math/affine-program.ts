import { solveLp, type LpResult } from "../relations/exact-simplex.js";
import type { Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import { allocation, budgetedArithmetic, useBudget } from "./affine-account.js";
import { exactDot } from "./affine-lift.js";
import type { AffineView } from "./affine-reduction.js";
import type { Budget } from "./budget.js";

type Solve = (objective?: readonly Rational[]) => LpResult;

function projectedRows(view: AffineView, op: RationalOperations) {
  return view.inequalities.map(({ row }) => ({
    cells: view.kernel.map((column) =>
      op.negate(exactDot(op, row.coefficients, column)),
    ),
    bound: op.add(
      exactDot(op, row.coefficients, view.point),
      op.negate(row.bound),
    ),
  }));
}

/** Keep projected constraints across classifications; scratch dies with the call. */
export function withAffineProgram<T>(
  budget: Budget,
  view: AffineView,
  run: (op: RationalOperations, solve: Solve) => T,
): T {
  const op = budgetedArithmetic(budget);
  const height = view.inequalities.length;
  const width = 2 * (view.kernel.length + height);
  useBudget(budget.checkDimension(height));
  useBudget(budget.checkDimension(width));
  const cells = BigInt(height + 1) * BigInt(width + 1);
  const lease = allocation(
    budget,
    6n * cells + 4n * BigInt(view.point.length + 1),
  );
  try {
    const rows = projectedRows(view, op);
    return run(op, (objective) => {
      // A second tableau also consumes allocation, even after the first dies.
      allocation(budget, 2n * cells).release();
      return solveLp(rows, view.kernel.length, objective, {
        op,
        dualWeights: objective !== undefined,
        checkpoint: (stage) => {
          useBudget(budget.charge({ work: 1 }));
          if (stage === "rebuild") allocation(budget, cells).release();
        },
      });
    });
  } finally {
    lease.release();
  }
}
