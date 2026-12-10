import { add, negate, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph, MixedFarkasWitness } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { checkMixedContradiction } from "./check-mixed-contradiction.js";

function tightBounds(
  graph: MixedGraph,
  point: Rational[],
): MixedGraph["edges"] {
  const vertices = [zero, ...point];
  return graph.edges
    .filter((edge) => {
      const gap = add(vertices[edge.to], negate(vertices[edge.from]));
      return gap.numerator === BigInt(edge.weight) * gap.denominator;
    })
    .map((edge) => ({ from: edge.from, to: edge.to, weight: 0 }));
}

/** Reconstruct tight rows independently from the input and checked point.
 * Every feasible displacement obeys these homogeneous rows. A nonzero signed
 * displacement rescales to >= 1; contradictions for both signs fix a coordinate.
 * No producer cone metadata, elimination or projection code is trusted.
 */
export function checkMixedFixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  coordinate: number,
  proof: MixedFarkasWitness[],
): boolean {
  try {
    if (
      !Number.isInteger(coordinate) ||
      coordinate < 0 ||
      coordinate >= graph.variables.length ||
      !Array.isArray(proof) ||
      proof.length !== 2 ||
      !checkMixedFeasible(graph, rows, point)
    )
      return false;
    const homogeneous = rows.map((row) => ({ ...row, constant: 0 }));
    return [1, -1].every((sign, i) =>
      checkMixedContradiction(
        {
          variables: graph.variables,
          edges: [
            ...tightBounds(graph, point),
            {
              from: sign > 0 ? 0 : coordinate + 1,
              to: sign > 0 ? coordinate + 1 : 0,
              weight: 1,
            },
          ],
        },
        homogeneous,
        proof[i],
      ),
    );
  } catch {
    return false;
  }
}
