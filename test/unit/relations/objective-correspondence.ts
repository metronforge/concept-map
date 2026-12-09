import assert from "node:assert/strict";
import {
  solveLp,
  type LpRow,
} from "../../../src/layout/relations/exact-simplex.js";
import type { ArrowTerm } from "../../../src/layout/relations/objective.js";
import { optimiseArrows } from "../../../src/layout/relations/optimise.js";
import {
  add,
  multiply,
  negate,
  ratio,
  type Rational,
} from "../../../src/layout/relations/rational.js";
import { exactOperations } from "../../../src/layout/relations/rational-operations.js";
import type { RelationGraph } from "../../../src/layout/relations/types.js";

type Edge = { from: number; to: number; weight: number };

const exact = (value: number) => ratio(BigInt(value));
const difference = (from: number, to: number, index: number) =>
  (index === to ? 1 : 0) - (index === from ? 1 : 0);
const dot = (a: readonly Rational[], b: readonly Rational[]) =>
  a.reduce((sum, value, axis) => add(sum, multiply(value, b[axis]!)), exact(0));
const differenceAt = (point: readonly Rational[], from: number, to: number) =>
  add(point[to]!, negate(point[from]!));
const atLeast = (a: Rational, b: Rational) =>
  a.numerator * b.denominator >= b.numerator * a.denominator;

export function sourceScore(
  point: readonly Rational[],
  terms: readonly ArrowTerm[],
  constant = 0,
) {
  return terms.reduce((score, { from, to, weight, offset }) => {
    const residual = add(differenceAt(point, from, to), exact(-offset));
    const magnitude = residual.numerator < 0 ? negate(residual) : residual;
    return add(score, multiply(exact(weight), magnitude));
  }, exact(constant));
}

export function sourceMember(
  point: readonly Rational[],
  edges: readonly Edge[],
) {
  return (
    point[0]?.numerator === 0n &&
    edges.every(({ from, to, weight }) =>
      atLeast(differenceAt(point, from, to), exact(weight)),
    )
  );
}

function liftedRows(
  size: number,
  edges: readonly Edge[],
  terms: readonly ArrowTerm[],
): LpRow[] {
  const total = size + terms.length;
  const cells = (value: (axis: number) => number) =>
    Array.from({ length: total }, (_, axis) => exact(value(axis)));
  const bounds = edges.map(({ from, to, weight }) => ({
    cells: cells((axis) => (axis < size ? difference(from, to, axis + 1) : 0)),
    bound: exact(weight),
  }));
  const epigraph = terms.flatMap(({ from, to, offset }, i) =>
    [1, -1].map((sign) => ({
      cells: cells((axis) =>
        axis < size
          ? -sign * difference(from, to, axis + 1)
          : Number(axis === size + i),
      ),
      bound: exact(-sign * offset),
    })),
  );
  return [...bounds, ...epigraph];
}

function dualBound(
  rows: readonly LpRow[],
  objective: readonly Rational[],
  weights: readonly Rational[],
  constant: number,
) {
  assert.equal(weights.length, rows.length);
  assert.ok(weights.every((weight) => weight.numerator >= 0n));
  for (const [axis, value] of objective.entries())
    assert.deepEqual(
      dot(
        weights,
        rows.map((row) => row.cells[axis]!),
      ),
      value,
    );
  return add(
    dot(
      weights,
      rows.map((row) => row.bound),
    ),
    exact(constant),
  );
}

/** Each source coordinate is an exact unit tick; vertex 0 is fixed at zero.
 * For a given source point, choose the absolute residual as each t. Conversely
 * each pair of epigraph inequalities gives t >= |residual|, independently of
 * whether w is positive. The LP lower bound therefore bounds the source. */
export function qualifyL1(
  feasibleSeed: number[],
  edges: Edge[],
  terms: ArrowTerm[],
  constant = 0,
) {
  assert.ok(
    terms.every(({ weight }) => Number.isSafeInteger(weight) && weight >= 0),
  );
  assert.ok(sourceMember(feasibleSeed.map(exact), edges));
  const variables = feasibleSeed.slice(1).map((_, axis) => `x${axis}`);
  const graph: RelationGraph = {
    variables,
    sizes: variables.map(() => 0),
    edges: edges.map((edge) => ({
      ...edge,
      source: { kind: "relation", id: "e", reverse: false },
    })),
  };
  const flow = optimiseArrows(graph, terms, feasibleSeed);
  if (!flow)
    return {
      kind: "unsupported",
      reason: "graph did not return a grid witness",
    } as const;
  assert.ok(flow.positions.every(Number.isSafeInteger));
  assert.equal(flow.positions.length, feasibleSeed.length);
  const graphPoint = flow.positions.map(exact);
  assert.ok(sourceMember(graphPoint, edges));
  const size = variables.length;
  const rows = liftedRows(size, edges, terms);
  const objective = [
    ...variables.map(() => exact(0)),
    ...terms.map(({ weight }) => exact(weight)),
  ];
  const lp = solveLp(rows, objective.length, objective, {
    op: exactOperations,
    checkpoint: () => {},
    dualWeights: true,
  });
  assert.equal(lp.status, "optimal");
  assert.ok(lp.weights);
  assert.equal(lp.point.length, objective.length);
  assert.ok(rows.every((row) => atLeast(dot(row.cells, lp.point), row.bound)));
  const affinePoint = [exact(0), ...lp.point.slice(0, size)];
  assert.ok(sourceMember(affinePoint, edges));
  const bound = dualBound(rows, objective, lp.weights, constant);
  assert.deepEqual(add(dot(objective, lp.point), exact(constant)), bound);
  const affineScore = sourceScore(affinePoint, terms, constant);
  const graphScore = sourceScore(graphPoint, terms, constant);
  assert.deepEqual(affineScore, bound);
  assert.deepEqual(graphScore, bound);
  return { kind: "qualified", graphPoint, affinePoint, bound } as const;
}
