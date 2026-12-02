import { ratio } from "./rational.js";
import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedGrid } from "./check-mixed-grid.js";

interface Constraint {
  terms: [number, bigint][];
  constant: bigint;
  equality: boolean;
}

function nearby(point: Rational[]): bigint[][] {
  return point.map(({ numerator: n, denominator: d }) => {
    const floor = n / d - (n % d < 0n ? 1n : 0n);
    const ceil = floor + (n % d !== 0n ? 1n : 0n);
    return [...new Set([floor, ceil, floor - 1n, ceil + 1n])];
  });
}

function constraints(graph: MixedGraph, rows: LinearRelation[]): Constraint[] {
  const index = new Map(graph.variables.map((v, i) => [v, i + 1]));
  return [
    ...graph.edges.map((e): Constraint => ({
      terms: [
        [e.to, 1n],
        [e.from, -1n],
      ],
      constant: BigInt(e.weight),
      equality: false,
    })),
    ...rows.map((r): Constraint => ({
      terms: r.terms.map((t) => [
        index.get(t.variable)!,
        BigInt(t.coefficient),
      ]),
      constant: BigInt(r.constant),
      equality: true,
    })),
  ];
}

function canComplete(
  input: Constraint[],
  values: (bigint | null)[],
  ranges: bigint[][],
): boolean {
  return input.every(({ terms, constant, equality }) => {
    let min = 0n;
    let max = 0n;
    for (const [i, coefficient] of terms) {
      const [low, high] =
        values[i] === null ? ranges[i] : [values[i], values[i]];
      min += coefficient * (coefficient >= 0n ? low : high);
      max += coefficient * (coefficient >= 0n ? high : low);
    }
    return max >= constant && (!equality || min <= constant);
  });
}

function differs(values: (bigint | null)[], excluded?: Rational[]): boolean {
  return (
    excluded === undefined ||
    excluded.some((v, i) => values[i + 1]! * v.denominator !== v.numerator)
  );
}

// Iterative depth-first search avoids a call-stack limit on wide systems.
function search(
  domains: bigint[][],
  input: Constraint[],
  remaining: number,
  excluded?: Rational[],
): Rational[] | null {
  const values: (bigint | null)[] = [0n, ...domains.map(() => null)];
  const ranges = [[0n, 0n], ...domains.map((d) => [d.at(-2)!, d.at(-1)!])];
  const choices = domains.map(() => 0);
  let depth = 1;
  let visit = true;
  while (depth > 0) {
    if (visit) {
      if (remaining-- === 0) return null;
      if (
        !canComplete(input, values, ranges) ||
        (depth === values.length && !differs(values, excluded))
      ) {
        depth--;
        visit = false;
        continue;
      }
      if (depth === values.length) return values.slice(1).map((n) => ratio(n!));
      choices[depth - 1] = 0;
    }
    const domain = domains[depth - 1];
    if (choices[depth - 1] < domain.length) {
      values[depth] = domain[choices[depth - 1]++];
      depth++;
      visit = true;
    } else {
      values[depth] = null;
      depth--;
      visit = false;
    }
  }
  return null;
}

/** Seek integer ticks in floor-1 through ceil+1 around a checked rational point.
 * maxNodes charges the root and every partial/complete assignment, including
 * pruned ones. An already integral, nonexcluded point needs no search nodes.
 * An optional checked grid point is excluded by exact value. Input checks,
 * arithmetic bit size and wall time are not bounded by this cap. Null means
 * undecided, including exhaustion or absence of a nearby integer solution.
 * This is not an integer infeasibility or uniqueness classifier.
 */
export function nearbyMixedGrid(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  maxNodes: number,
  excluded?: Rational[],
): Rational[] | null {
  if (!Number.isSafeInteger(maxNodes) || maxNodes < 0)
    throw new RangeError(
      "Mixed grid node budget must be a nonnegative safe integer",
    );
  if (!checkMixedFeasible(graph, rows, point)) return null;
  if (excluded !== undefined && !checkMixedGrid(graph, rows, excluded))
    return null;
  if (
    checkMixedGrid(graph, rows, point) &&
    differs([0n, ...point.map((v) => v.numerator / v.denominator)], excluded)
  )
    return point;
  const result = search(
    nearby(point),
    constraints(graph, rows),
    maxNodes,
    excluded,
  );
  return result && checkMixedGrid(graph, rows, result) ? result : null;
}
