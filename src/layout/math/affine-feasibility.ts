import { solveLp } from "../relations/exact-simplex.js";
import { zero, type Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import {
  account,
  allocation,
  budgetedArithmetic,
  useBudget,
  type Unfinished,
} from "./affine-account.js";
import { applyLift, exactDot } from "./affine-lift.js";
import {
  ownedVector,
  requireAffineView,
  type AffineView,
  type WeightedOccurrence,
} from "./affine-reduction.js";
import type { Budget } from "./budget.js";

export interface AffineWitness {
  readonly kind: "point-candidate";
  readonly view: AffineView;
  readonly point: readonly Rational[];
  readonly domain: "requested" | "rational-relaxation";
  readonly release: () => void;
}

export type AffineFeasibility =
  | AffineWitness
  | Unfinished
  | { readonly kind: "unsupported"; readonly reason: "residual-formula" }
  | {
      readonly kind: "linear-candidate";
      readonly terms: readonly WeightedOccurrence[];
      readonly view: AffineView;
      readonly release: () => void;
    };

const witnesses = new WeakSet<AffineWitness>();

export function requireAffineWitness(witness: AffineWitness): AffineView {
  if (!witnesses.has(witness))
    throw new TypeError("Expected a live affine witness");
  return witness.view;
}

function issueWitness(
  budget: Budget,
  view: AffineView,
  point: readonly Rational[],
): AffineWitness {
  const retained = allocation(budget, 2n * BigInt(point.length) + 1n);
  const witness: AffineWitness = Object.freeze({
    kind: "point-candidate",
    view,
    point: ownedVector(point),
    domain:
      view.scope.domain.kind === "grid" ? "rational-relaxation" : "requested",
    release: () => {
      witnesses.delete(witness);
      retained.release();
    },
  });
  witnesses.add(witness);
  return witness;
}

function certify(
  budget: Budget,
  view: AffineView,
  op: RationalOperations,
  weights: Rational[],
): AffineFeasibility {
  const { state } = requireAffineView(view);
  const residual = state.point.map((_, axis) =>
    view.inequalities.reduce(
      (sum, occurrence, i) =>
        op.add(
          sum,
          op.multiply(weights[i]!, occurrence.row.coefficients[axis]!),
        ),
      zero,
    ),
  );
  const pairs = view.inequalities.map((occurrence, i) => ({
    occurrence,
    weight: weights[i]!,
  }));
  state.rows.forEach((row, j) =>
    pairs.push({
      occurrence: view.equalities[row.id]!,
      weight: op.negate(exactDot(op, residual, state.duals[j]!)),
    }),
  );
  return issueExclusion(budget, view, pairs);
}

function issueExclusion(
  budget: Budget,
  view: AffineView,
  pairs: readonly WeightedOccurrence[],
): AffineFeasibility {
  const retained = allocation(budget, 2n * BigInt(pairs.length) + 1n);
  return {
    kind: "linear-candidate",
    view,
    terms: Object.freeze(
      pairs.map(({ occurrence, weight }) =>
        Object.freeze({ occurrence, weight: Object.freeze({ ...weight }) }),
      ),
    ),
    release: () => {
      retained.release();
    },
  };
}

function impossible(): never {
  throw new Error("Zero-objective feasibility cannot be unbounded");
}

function runSimplex(budget: Budget, view: AffineView): AffineFeasibility {
  const op = budgetedArithmetic(budget);
  const height = view.inequalities.length;
  const width = 2 * (view.kernel.length + height);
  useBudget(budget.checkDimension(height));
  useBudget(budget.checkDimension(width));
  const cells = BigInt(height + 1) * BigInt(width + 1);
  const lease = allocation(
    budget,
    4n * cells + 4n * BigInt(view.point.length + 1),
  );
  try {
    const rows = view.inequalities.map(({ row }) => ({
      cells: view.kernel.map((column) =>
        op.negate(exactDot(op, row.coefficients, column)),
      ),
      bound: op.add(
        exactDot(op, row.coefficients, view.point),
        op.negate(row.bound),
      ),
    }));
    const result = solveLp(rows, view.kernel.length, [], {
      op,
      checkpoint: (stage) => {
        useBudget(budget.charge({ work: 1 }));
        if (stage === "rebuild") allocation(budget, cells).release();
      },
    });
    if (result.status === "infeasible")
      return certify(budget, view, op, result.weights);
    if (result.status === "unbounded") return impossible();
    return issueWitness(
      budget,
      view,
      applyLift(op, view.point, view.kernel, result.point),
    );
  } finally {
    lease.release();
  }
}

/** Only the complete conjunctive rational relaxation is solved by simplex. */
export function affineFeasibility(view: AffineView): AffineFeasibility {
  const { budget } = requireAffineView(view);
  return account(() => {
    useBudget(budget.checkpoint());
    return view.complete
      ? runSimplex(budget, view)
      : { kind: "unsupported", reason: "residual-formula" };
  });
}
