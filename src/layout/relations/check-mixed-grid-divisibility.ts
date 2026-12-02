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

/** Reconstruct one original equality. Its combined integer coefficients must
 * have a nonzero gcd that does not divide its constant. No search or rational
 * classification is trusted; the equality alone excludes every grid point.
 */
export function checkMixedGridDivisibility(
  graph: MixedGraph,
  rows: LinearRelation[],
  equality: number,
): boolean {
  try {
    if (!Number.isSafeInteger(equality) || equality < 0) return false;
    const row = rows[equality];
    const coefficients = new Map(graph.variables.map((id) => [id, 0n]));
    if (coefficients.size !== graph.variables.length) return false;
    for (const term of row.terms) {
      const current = coefficients.get(term.variable);
      if (current === undefined) return false;
      coefficients.set(term.variable, current + integer(term.coefficient));
    }
    const divisor = [...coefficients.values()].reduce(gcd, 0n);
    return divisor !== 0n && integer(row.constant) % divisor !== 0n;
  } catch {
    return false;
  }
}
