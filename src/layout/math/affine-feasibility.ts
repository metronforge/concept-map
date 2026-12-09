import { withAffineProgram } from "./affine-program.js";
import { liftWeights, ownTerms } from "./affine-support.js";
import { type Rational } from "../relations/rational.js";
import type { RationalOperations } from "../relations/rational-operations.js";
import {
  account,
  retain,
  useBudget,
  type ExecutionBudget,
  type Unfinished,
} from "./affine-account.js";
import { applyLift } from "./affine-lift.js";
import {
  ownedVector,
  withAffineBorrow,
  type BorrowedAffineView,
  type AffineView,
} from "./affine-view.js";
import type { WeightedOccurrence } from "./affine-reduction.js";
import { affineLifetime } from "./affine-lifetime.js";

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

const witnesses = new WeakMap<
  AffineWitness,
  ReturnType<typeof affineLifetime> | null
>();

export function withWitnessBorrow<T>(
  witness: AffineWitness,
  run: (input: BorrowedAffineView) => T,
): T | { readonly kind: "closed" } {
  const lifetime = witnesses.get(witness);
  if (lifetime === undefined)
    throw new TypeError("Expected an issued affine witness");
  if (!lifetime) return { kind: "closed" };
  return lifetime.borrow(() =>
    withAffineBorrow(witness.view, run, lifetime.active),
  );
}

function issueWitness(
  budget: ExecutionBudget,
  view: AffineView,
  point: readonly Rational[],
): AffineWitness {
  return retain(budget, 2n * BigInt(point.length) + 1n, (release) => {
    const lifetime = affineLifetime(release);
    const witness: AffineWitness = Object.freeze({
      kind: "point-candidate",
      view,
      point: ownedVector(point),
      domain:
        view.scope.domain.kind === "grid" ? "rational-relaxation" : "requested",
      release: () => {
        witnesses.set(witness, null);
        lifetime.close();
      },
    });
    witnesses.set(witness, lifetime);
    return witness;
  });
}

function certify(
  input: BorrowedAffineView,
  op: RationalOperations,
  weights: Rational[],
): AffineFeasibility {
  return issueExclusion(
    input.budget,
    input.view,
    liftWeights(input, op, weights),
  );
}

function issueExclusion(
  budget: ExecutionBudget,
  view: AffineView,
  pairs: readonly WeightedOccurrence[],
): AffineFeasibility {
  return retain(budget, 2n * BigInt(pairs.length) + 1n, (release) => ({
    kind: "linear-candidate",
    view,
    terms: ownTerms(pairs),
    release,
  }));
}

function impossible(): never {
  throw new Error("Zero-objective feasibility cannot be unbounded");
}

function runSimplex(input: BorrowedAffineView): AffineFeasibility {
  const { budget, view } = input;
  return withAffineProgram(input, (op, solve) => {
    const result = solve();
    if (result.status === "infeasible")
      return certify(input, op, result.weights);
    if (result.status === "unbounded") return impossible();
    return issueWitness(
      budget,
      view,
      applyLift(op, view.point, view.kernel, result.point),
    );
  });
}

/** Only the complete conjunctive rational relaxation is solved by simplex.
 * Logical alternatives retain their source OR as residual, so this path
 * issues no feasibility or fixedness result with borrowed branch ancestry. */
export function affineFeasibility(view: AffineView): AffineFeasibility {
  return withAffineBorrow(view, (input) =>
    account(() => {
      useBudget(input.budget.checkpoint);
      return view.complete
        ? runSimplex(input)
        : { kind: "unsupported", reason: "residual-formula" };
    }),
  );
}
