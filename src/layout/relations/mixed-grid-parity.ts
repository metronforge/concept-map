import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedGridCombination } from "./check-mixed-grid-divisibility.js";

function parityRow(graph: MixedGraph, row: LinearRelation): bigint {
  let bits = (BigInt(row.constant) & 1n) << BigInt(graph.variables.length);
  for (const { variable, coefficient } of row.terms) {
    const column = graph.variables.indexOf(variable);
    if (column < 0) throw new RangeError("Unknown mixed variable");
    bits ^= (BigInt(coefficient) & 1n) << BigInt(column);
  }
  return bits;
}

/** Eliminate over F2, retaining source-row subsets. A zero coefficient row
 * with odd constant proposes a divisibility proof over the original integers.
 * XOR tracks subsets modulo two; the independent checker reconstructs their
 * integer sum. Null excludes no solutions, including conflicts modulo odd primes.
 * At most rows * variables elimination steps; bigint size and wall time are
 * not bounded by the rational projection or nearby-search caps.
 */
export function mixedGridParity(
  graph: MixedGraph,
  rows: LinearRelation[],
): bigint[] | null {
  const basis = new Map<number, { bits: bigint; origin: bigint }>();
  const constant = 1n << BigInt(graph.variables.length);
  for (let i = 0; i < rows.length; i++) {
    let bits = parityRow(graph, rows[i]);
    let origin = 1n << BigInt(i);
    for (let column = 0; column < graph.variables.length; column++) {
      if ((bits & (1n << BigInt(column))) === 0n) continue;
      const pivot = basis.get(column);
      if (!pivot) {
        basis.set(column, { bits, origin });
        break;
      }
      bits ^= pivot.bits;
      origin ^= pivot.origin;
    }
    if (bits !== constant) continue;
    const weights = rows.map((_, j) => (origin >> BigInt(j)) & 1n);
    if (checkMixedGridCombination(graph, rows, weights)) return weights;
  }
  return null;
}
