import { useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { ObjectiveCertificate } from "../math/check-objective.js";
import type { ArrowTerm } from "./objective.js";
import type { RelationGraph } from "../math/types.js";

const integer = (n: number) => Number.isSafeInteger(n);
const magnitude = (n: bigint) => (n < 0n ? -n : n);

export function sketchSupport(
  budget: Budget,
  graph: RelationGraph,
  terms: readonly ArrowTerm[],
  point: readonly number[],
  { slopes, flows }: ObjectiveCertificate,
) {
  if (
    point.length !== graph.variables.length + 1 ||
    point[0] !== 0 ||
    !point.every(integer) ||
    flows.length !== graph.edges.length ||
    slopes.length !== terms.length
  )
    return;
  if (!satisfiesSketch(budget, graph, point)) return;
  const coefficients = Array<bigint>(point.length).fill(0n);
  let offset = 0n;
  let score = 0n;
  for (const [i, { from, to, weight, offset: shift }] of terms.entries()) {
    const slope = slopes[i]!;
    if (
      !integer(slope) ||
      !integer(weight) ||
      !integer(shift) ||
      Math.abs(slope) > weight
    )
      return;
    // Signed safe integral operands fit 54 bits; product and any admitted
    useBudget(() => budget.arithmetic(108, 128n, 5));
    const w = BigInt(slope);
    offset += w * BigInt(shift);
    coefficients[from]! += w;
    coefficients[to]! -= w;
    score +=
      BigInt(weight) *
      magnitude(BigInt(point[from]!) - BigInt(point[to]!) + BigInt(shift));
  }
  return { coefficients, offset, score };
}

function satisfiesSketch(
  budget: Budget,
  graph: RelationGraph,
  point: readonly number[],
) {
  for (const { from, to, weight } of graph.edges) {
    useBudget(() => budget.arithmetic(54, 55n, 1));
    if (BigInt(point[to]!) - BigInt(point[from]!) < BigInt(weight))
      return false;
  }
  return true;
}
