import { ratio } from "../math/rational.js";
import type { Rational } from "../math/rational.js";

export interface GridConstraint {
  terms: [number, bigint][];
  constant: bigint;
  equality: boolean;
}

export function nearbyIntegers(point: Rational[]): bigint[][] {
  return point.map(({ numerator: n, denominator: d }) => {
    const floor = n / d - (n % d < 0n ? 1n : 0n);
    const ceil = floor + (n % d !== 0n ? 1n : 0n);
    return [...new Set([floor, ceil, floor - 1n, ceil + 1n])];
  });
}

function canComplete(
  input: GridConstraint[],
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

export function differs(
  values: (bigint | null)[],
  excluded?: Rational[],
): boolean {
  return (
    excluded === undefined ||
    excluded.some((v, i) => values[i + 1]! * v.denominator !== v.numerator)
  );
}

function range(domain: bigint[]): bigint[] {
  return [
    domain.reduce((a, b) => (a < b ? a : b)),
    domain.reduce((a, b) => (a > b ? a : b)),
  ];
}

// Iterative depth-first search avoids a call-stack limit on wide systems.
export function searchGrid(
  domains: bigint[][],
  input: GridConstraint[],
  budget: { remaining: number },
  excluded?: Rational[],
): Rational[] | null {
  const values: (bigint | null)[] = [0n, ...domains.map(() => null)];
  const ranges = [[0n, 0n], ...domains.map(range)];
  const choices = domains.map(() => 0);
  let depth = 1;
  let visit = true;
  while (depth > 0) {
    if (visit) {
      if (budget.remaining-- <= 0) return null;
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
