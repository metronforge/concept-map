import {
  account,
  budgetedArithmetic,
  retain,
  useBudget,
  type Unfinished,
} from "./affine-account.js";
import { withWitnessBorrow, type AffineWitness } from "./affine-feasibility.js";
import { applyLift, exactDot } from "./affine-lift.js";
import { withAffineProgram } from "./affine-program.js";
import type { WeightedOccurrence } from "./affine-reduction.js";
import { liftWeights, ownTerms } from "./affine-support.js";
import { ownedVector, type BorrowedAffineView } from "./affine-view.js";
import { requireMinimum, type AffineMinimum } from "./objective-context.js";
import type { ExactRational, ExactVector } from "./values.js";

interface MinimumCandidate {
  readonly kind: "minimum-candidate";
  readonly expected: AffineMinimum;
  readonly point: ExactVector;
  readonly score: ExactRational;
  readonly lower: ExactRational;
  readonly terms: readonly WeightedOccurrence[];
  readonly release: () => void;
}

type Outcome =
  | MinimumCandidate
  | Unfinished
  | {
      readonly kind: "unsupported";
      readonly reason:
        "grid" | "residual-formula" | "unbounded-without-certificate";
    };

function produce(input: BorrowedAffineView, expected: AffineMinimum): Outcome {
  const { view, budget } = input;
  return withAffineProgram(input, (op, solve) => {
    const objective = view.kernel.map((column) =>
      exactDot(op, expected.coefficients, column),
    );
    const result = solve(objective);
    if (result.status === "unbounded")
      return { kind: "unsupported", reason: "unbounded-without-certificate" };
    if (result.status !== "optimal" || !result.weights)
      throw new Error("Inconsistent affine optimum for admitted incumbent");
    const point = applyLift(op, view.point, view.kernel, result.point);
    const terms = liftWeights(input, op, result.weights, (axis) =>
      op.negate(expected.coefficients[axis]!),
    );
    const score = evaluate(op, expected, point);
    const lower = op.add(evaluate(op, expected, view.point), result.value);
    return retain(
      budget,
      BigInt(point.length) + 2n * BigInt(terms.length) + 3n,
      (release) =>
        Object.freeze({
          kind: "minimum-candidate",
          expected,
          point: ownedVector(point),
          score: Object.freeze(score),
          lower: Object.freeze(lower),
          terms: ownTerms(terms),
          release,
        }),
    );
  });
}

function evaluate(
  op: ReturnType<typeof budgetedArithmetic>,
  expected: AffineMinimum,
  point: ExactVector,
) {
  return op.add(expected.offset, exactDot(op, expected.coefficients, point));
}

/** Preserve an existing feasible producer candidate regardless of search outcome. */
export function affineMinimum(
  incumbent: AffineWitness,
  expected: AffineMinimum,
) {
  requireMinimum(expected);
  const outcome = withWitnessBorrow(incumbent, (input) => {
    if (input.view.scope !== expected.scope)
      throw new TypeError("Expected the incumbent's exact scope");
    return account<Outcome>(() => {
      useBudget(input.budget.checkpoint);
      if (expected.scope.domain.kind !== "rational")
        return { kind: "unsupported", reason: "grid" };
      if (!input.view.complete)
        return { kind: "unsupported", reason: "residual-formula" };
      return produce(input, expected);
    });
  });
  return { incumbent, outcome };
}
