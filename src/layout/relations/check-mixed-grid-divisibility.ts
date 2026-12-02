import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";

function integer(value: number | bigint): bigint {
  if (typeof value !== "bigint" && !Number.isSafeInteger(value))
    throw new RangeError("Unsafe mixed input");
  return BigInt(value);
}

function gcd(a: bigint, b: bigint): bigint {
  while (b !== 0n) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
}

/** Independently reconstruct an integer combination of original equalities.
 * A nonzero coefficient gcd that cannot divide the constant excludes every
 * grid point. No row reduction, claimed divisor or search result is trusted.
 */
export function checkMixedGridCombination(
  graph: MixedGraph,
  rows: LinearRelation[],
  weights: bigint[],
): boolean {
  try {
    if (weights.length !== rows.length) return false;
    const coefficients = new Map(graph.variables.map((id) => [id, 0n]));
    if (coefficients.size !== graph.variables.length) return false;
    let constant = 0n;
    for (let i = 0; i < rows.length; i++) {
      const weight = weights[i];
      if (typeof weight !== "bigint") return false;
      constant += weight * integer(rows[i].constant);
      for (const term of rows[i].terms) {
        const current = coefficients.get(term.variable);
        if (current === undefined) return false;
        coefficients.set(
          term.variable,
          current + weight * integer(term.coefficient),
        );
      }
    }
    const divisor = [...coefficients.values()].reduce(gcd, 0n);
    return divisor !== 0n && constant % divisor !== 0n;
  } catch {
    return false;
  }
}

/** Check one original equality, combining duplicate variable terms. */
export function checkMixedGridDivisibility(
  graph: MixedGraph,
  rows: LinearRelation[],
  equality: number,
): boolean {
  if (
    !Number.isSafeInteger(equality) ||
    equality < 0 ||
    equality >= rows.length
  )
    return false;
  return checkMixedGridCombination(graph, [rows[equality]], [1n]);
}
