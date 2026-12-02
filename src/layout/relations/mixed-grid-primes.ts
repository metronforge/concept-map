import type { LinearRelation } from "./linear.js";
import type { MixedGraph } from "./mixed-rows.js";
import { checkMixedGridCombination } from "./check-mixed-grid-divisibility.js";

const mod = (value: bigint, prime: bigint) => ((value % prime) + prime) % prime;

function fieldRow(graph: MixedGraph, row: LinearRelation, prime: bigint) {
  const values = graph.variables.map(() => 0n);
  for (const { variable, coefficient } of row.terms) {
    const column = graph.variables.indexOf(variable);
    if (column < 0) throw new RangeError("Unknown mixed variable");
    values[column] = mod(values[column] + BigInt(coefficient), prime);
  }
  return [...values, mod(BigInt(row.constant), prime)];
}

function subtract(
  target: bigint[],
  pivot: bigint[],
  factor: bigint,
  prime: bigint,
) {
  for (let i = 0; i < target.length; i++)
    target[i] = mod(target[i] - factor * pivot[i], prime);
}

function normalize(
  values: bigint[],
  weights: bigint[],
  column: number,
  prime: bigint,
) {
  let inverse = 1n;
  while (mod(values[column] * inverse, prime) !== 1n) inverse++;
  for (let i = 0; i < values.length; i++)
    values[i] = mod(values[i] * inverse, prime);
  for (let i = 0; i < weights.length; i++)
    weights[i] = mod(weights[i] * inverse, prime);
}

function eliminate(graph: MixedGraph, rows: LinearRelation[], prime: bigint) {
  const basis = new Map<number, { values: bigint[]; weights: bigint[] }>();
  for (let i = 0; i < rows.length; i++) {
    const values = fieldRow(graph, rows[i], prime);
    const weights = rows.map((_, j) => (i === j ? 1n : 0n));
    for (let column = 0; column < graph.variables.length; column++) {
      if (values[column] === 0n) continue;
      const pivot = basis.get(column);
      if (!pivot) {
        normalize(values, weights, column, prime);
        basis.set(column, { values, weights });
        break;
      }
      const factor = values[column];
      subtract(values, pivot.values, factor, prime);
      subtract(weights, pivot.weights, factor, prime);
    }
    if (values.slice(0, -1).some((v) => v !== 0n)) continue;
    if (values.at(-1) !== 0n && checkMixedGridCombination(graph, rows, weights))
      return weights;
  }
  return null;
}

/** Try F3, F5 and F7 after earlier divisibility proposals miss. Track source
 * weights modulo the prime, then independently check their original integer
 * combination. Nonzero constants with zero field coefficients exclude grid
 * points. Null is undecided, including conflicts at other primes or powers.
 * At most three times rows * variables eliminations; vector sizes depend on
 * input size. Existing projection/search caps do not bound this work or time.
 */
export function mixedGridOddPrimes(graph: MixedGraph, rows: LinearRelation[]) {
  for (const prime of [3n, 5n, 7n]) {
    const weights = eliminate(graph, rows, prime);
    if (weights) return weights;
  }
  return null;
}
