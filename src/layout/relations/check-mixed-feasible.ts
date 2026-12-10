import { add, multiply, negate, ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph } from "./mixed-rows.js";

function integer(value: number | bigint): bigint {
  if (typeof value !== "bigint" && !Number.isSafeInteger(value))
    throw new RangeError("Unsafe mixed input");
  return BigInt(value);
}

function valid(graph: MixedGraph, values: Rational[]): boolean {
  return (
    values.length === graph.variables.length &&
    new Set(graph.variables).size === graph.variables.length &&
    [...values].every(
      (v) =>
        typeof v.numerator === "bigint" &&
        typeof v.denominator === "bigint" &&
        v.denominator > 0n,
    ) &&
    graph.edges.every((e) =>
      [e.from, e.to].every(
        (v) => Number.isSafeInteger(v) && v >= 0 && v <= values.length,
      ),
    )
  );
}

function equalitiesHold(
  graph: MixedGraph,
  rows: LinearRelation[],
  values: Rational[],
): boolean {
  const index = new Map(graph.variables.map((v, i) => [v, i]));
  return rows.every((row) => {
    const left = row.terms.reduce((sum, term) => {
      const at = index.get(term.variable);
      if (at === undefined) throw new Error("Unknown mixed variable");
      return add(sum, multiply(ratio(integer(term.coefficient)), values[at]));
    }, zero);
    return left.numerator === integer(row.constant) * left.denominator;
  });
}

/** Direct substitution into original rows, independent of projection/nullspace. */
export function checkMixedFeasible(
  graph: MixedGraph,
  rows: LinearRelation[],
  values: Rational[],
): boolean {
  try {
    if (!valid(graph, values)) return false;
    const vertices = [zero, ...values];
    for (const edge of graph.edges) {
      const gap = add(vertices[edge.to], negate(vertices[edge.from]));
      if (gap.numerator < integer(edge.weight) * gap.denominator) return false;
    }
    return equalitiesHold(graph, rows, values);
  } catch {
    return false;
  }
}
