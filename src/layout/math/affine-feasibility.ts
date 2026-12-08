import { withAffineProgram } from "./affine-program.js";
import { liftWeights, ownTerms } from "./affine-support.js";
import { type Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import {
  account,
  allocation,
  useBudget,
  type Unfinished,
} from "./affine-account.js";
import { applyLift } from "./affine-lift.js";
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
  return issueExclusion(budget, view, liftWeights(view, op, weights));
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
    terms: ownTerms(pairs),
    release: () => {
      retained.release();
    },
  };
}

function impossible(): never {
  throw new Error("Zero-objective feasibility cannot be unbounded");
}

function runSimplex(budget: Budget, view: AffineView): AffineFeasibility {
  return withAffineProgram(budget, view, (op, solve) => {
    const result = solve();
    if (result.status === "infeasible")
      return certify(budget, view, op, result.weights);
    if (result.status === "unbounded") return impossible();
    return issueWitness(
      budget,
      view,
      applyLift(op, view.point, view.kernel, result.point),
    );
  });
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
