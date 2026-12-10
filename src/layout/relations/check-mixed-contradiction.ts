import { add, multiply, negate, ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph, MixedFarkasWitness } from "./mixed-rows.js";

function integer(value: number | bigint): bigint {
  if (typeof value !== "bigint" && !Number.isSafeInteger(value))
    throw new RangeError("Unsafe mixed input");
  return BigInt(value);
}

function valid(weight: Rational): boolean {
  return (
    typeof weight.numerator === "bigint" &&
    typeof weight.denominator === "bigint" &&
    weight.denominator > 0n
  );
}

function validProof(
  graph: MixedGraph,
  rows: LinearRelation[],
  proof: MixedFarkasWitness,
): boolean {
  return (
    proof.bounds.length === graph.edges.length &&
    proof.equalities.length === rows.length &&
    [...proof.bounds, ...proof.equalities].every(valid) &&
    proof.bounds.every((w) => w.numerator >= 0n)
  );
}

/** Check the weighted original rows directly, without projection or elimination. */
export function checkMixedContradiction(
  graph: MixedGraph,
  equalities: LinearRelation[],
  proof: MixedFarkasWitness,
): boolean {
  try {
    if (!validProof(graph, equalities, proof)) return false;
    const left = graph.variables.map(() => zero);
    const index = new Map(graph.variables.map((id, i) => [id, i]));
    if (index.size !== graph.variables.length) return false;
    let right = zero;
    for (const [i, edge] of graph.edges.entries()) {
      const weight = proof.bounds[i];
      if (edge.to) left[edge.to - 1] = add(left[edge.to - 1], weight);
      if (edge.from)
        left[edge.from - 1] = add(left[edge.from - 1], negate(weight));
      right = add(right, multiply(weight, ratio(integer(edge.weight))));
    }
    for (const [i, row] of equalities.entries()) {
      const weight = proof.equalities[i];
      for (const term of row.terms) {
        const at = index.get(term.variable);
        if (at === undefined) return false;
        left[at] = add(
          left[at],
          multiply(weight, ratio(integer(term.coefficient))),
        );
      }
      right = add(right, multiply(weight, ratio(integer(row.constant))));
    }
    return right.numerator > 0n && left.every((v) => v.numerator === 0n);
  } catch {
    return false;
  }
}
