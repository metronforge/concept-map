import { add, negate, zero } from "./rational.js";
import type { Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { MixedGraph, MixedFarkasWitness } from "./mixed-rows.js";
import { checkMixedFeasible } from "./check-mixed-feasible.js";
import { projectMixedContradiction } from "./mixed-contradiction.js";

function cone(
  graph: MixedGraph,
  point: Rational[],
  coordinate: number,
  sign: number,
): MixedGraph {
  const values = [zero, ...point];
  const edges = graph.edges
    .filter(({ from, to, weight }) => {
      const gap = add(values[to], negate(values[from]));
      return gap.numerator === BigInt(weight) * gap.denominator;
    })
    .map((edge) => ({ ...edge, weight: 0 }));
  edges.push({
    from: sign === 1 ? 0 : coordinate + 1,
    to: sign === 1 ? coordinate + 1 : 0,
    weight: 1,
  });
  return { variables: graph.variables, edges };
}

/** Prove one rational coordinate fixed at a feasible point using two signed
 * tight-cone Farkas vectors. maxRows applies separately to each signed search;
 * at most twice that many input/projected rows are generated. It does not
 * bound rational bit size, input width, checking cost or wall time. Null means
 * no proof (including exhaustion), never motion or a whole-system status.
 */
export function projectMixedFixed(
  graph: MixedGraph,
  rows: LinearRelation[],
  point: Rational[],
  coordinate: number,
  maxRows: number,
): MixedFarkasWitness[] | null {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
  if (
    !Number.isInteger(coordinate) ||
    coordinate < 0 ||
    coordinate >= graph.variables.length ||
    !checkMixedFeasible(graph, rows, point)
  )
    return null;
  const homogeneous = rows.map((row) => ({ ...row, constant: 0 }));
  const proof: MixedFarkasWitness[] = [];
  for (const sign of [1, -1]) {
    const result = projectMixedContradiction(
      cone(graph, point, coordinate, sign),
      homogeneous,
      maxRows,
    );
    if (!result) return null;
    proof.push(result);
  }
  return proof;
}
