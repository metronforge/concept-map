import type { Rational } from "../relations/rational.js";
import type { Budget } from "./budget.js";
import { integerDot, type GridArithmetic } from "./grid-arithmetic.js";
import {
  checkTickEquation,
  inTicks,
  type GridPremise,
} from "./grid-equalities.js";
import { checkGridTransform, produceGridTransform } from "./grid-hermite.js";
import { checkGridObstruction } from "./grid-obstruction.js";
import { solveGridTransform } from "./grid-solve.js";
import type { WeightedPremise } from "./proof-receipt.js";
import type { Scope } from "./scope.js";
import type { ExactVector } from "./values.js";

export type GridLayer =
  | Readonly<{
      kind: "lattice";
      point: ExactVector;
      basis: readonly ExactVector[];
    }>
  | Readonly<{ kind: "excluded"; terms: readonly WeightedPremise[] }>;

function ownVector(values: Rational[]): ExactVector {
  return Object.freeze(values.map((value) => Object.freeze(value)));
}

function checkedObstruction(
  scope: Scope,
  premises: readonly GridPremise[],
  weights: readonly Rational[],
  budget: Budget,
): GridLayer {
  const terms = premises.map(({ occurrence }, i) =>
    Object.freeze({ occurrence, weight: Object.freeze(weights[i]!) }),
  );
  if (!checkGridObstruction(scope, terms, budget))
    throw new Error("Grid obstruction failed independent replay");
  return Object.freeze({ kind: "excluded", terms: Object.freeze(terms) });
}

export function checkedLayer(
  scope: Scope,
  domain: Extract<Scope["domain"], { kind: "grid" }>,
  premises: readonly GridPremise[],
  op: GridArithmetic,
  budget: Budget,
): GridLayer {
  const width = scope.model.space.coordinates.length;
  const equations = premises.map((premise) =>
    inTicks(premise, domain.step, op),
  );
  if (
    !equations.every((row, i) =>
      checkTickEquation(premises[i]!, domain.step, row, op),
    )
  )
    throw new Error("Tick equation failed original-coordinate replay");
  const transform = produceGridTransform(equations, width, op);
  if (!checkGridTransform(equations, width, transform, op))
    throw new Error("Integer transform failed independent replay");
  const solution = solveGridTransform(transform, equations, op);
  if (solution.kind === "excluded") {
    return checkedObstruction(scope, premises, solution.weights, budget);
  }
  const asCoordinate = (value: bigint) =>
    op.product({ numerator: value, denominator: 1n }, domain.step);
  const { fixed } = solution;
  const point = ownVector(
    transform.transform.map((row) =>
      asCoordinate(integerDot(op.int, row.slice(0, fixed.length), fixed)),
    ),
  );
  const basis = Array.from({ length: width - fixed.length }, (_, j) =>
    ownVector(
      transform.transform.map((row) => asCoordinate(row[j + fixed.length]!)),
    ),
  );
  return Object.freeze({ kind: "lattice", point, basis: Object.freeze(basis) });
}
