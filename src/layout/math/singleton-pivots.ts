import { ratio, type divide, type Rational } from "../relations/rational.js";
import { budgetedArithmetic, useBudget } from "./affine-account.js";
import type { Budget } from "./budget.js";
import type { Occurrence } from "./formula.js";

export interface SingletonPivot {
  readonly axis: number;
  readonly occurrence: Occurrence;
}

function cells(
  budget: Budget,
  occurrence: Occurrence,
  visit: (axis: number, value: Rational) => void,
) {
  const coefficients = occurrence.row.coefficients;
  for (let start = 0; start < coefficients.length; start += 64) {
    const end = Math.min(start + 64, coefficients.length);
    useBudget(() => budget.charge({ work: end - start }));
    for (let axis = start; axis < end; axis++) {
      const value = coefficients[axis]!;
      if (value.numerator !== 0n) visit(axis, value);
    }
  }
}

function nextAxis(
  budget: Budget,
  occurrence: Occurrence,
  fixed: Uint8Array,
  unaryOnly: boolean,
) {
  let pivot = -1;
  cells(budget, occurrence, (axis) => {
    if (unaryOnly || fixed[axis] === 0) pivot = pivot === -1 ? axis : -2;
  });
  return pivot >= 0 && fixed[pivot] === 0 ? pivot : -1;
}

function appendPass(
  budget: Budget,
  equalities: readonly Occurrence[],
  fixed: Uint8Array,
  pivots: SingletonPivot[],
  unaryOnly: boolean,
) {
  for (const occurrence of equalities) {
    if (pivots.length === fixed.length) break;
    useBudget(() => budget.charge({ work: 1 }));
    const axis = nextAxis(budget, occurrence, fixed, unaryOnly);
    if (axis < 0) continue;
    fixed[axis] = 1;
    pivots.push(Object.freeze({ axis, occurrence }));
  }
}

export function orderPivots(
  budget: Budget,
  equalities: readonly Occurrence[],
  dimension: number,
) {
  const fixed = new Uint8Array(dimension);
  const pivots: SingletonPivot[] = [];
  appendPass(budget, equalities, fixed, pivots, true);
  while (pivots.length < dimension) {
    const before = pivots.length;
    appendPass(budget, equalities, fixed, pivots, false);
    if (pivots.length === before) return undefined;
  }
  return Object.freeze(pivots);
}

function dividePivot(
  budget: Budget,
  divideExact: typeof divide,
  value: Rational,
  coefficient: Rational,
) {
  const num = coefficient.numerator;
  if (coefficient.denominator !== 1n) return divideExact(value, coefficient);
  if (num === 1n) return value;
  if (value.denominator !== 1n) return divideExact(value, coefficient);
  if (num !== -1n && num !== 2n && num !== -2n)
    return divideExact(value, coefficient);
  useBudget(() => budget.charge({ work: 1 }));
  if (value.numerator < -(1n << 53n) || value.numerator >= 1n << 53n)
    return divideExact(value, coefficient);
  // Negation can widen the signed minimum by one bit. A denominator of
  // two bounds reduction to constant work, including sign normalization.
  useBudget(() => budget.arithmetic(54, 55n, 8));
  return ratio(value.numerator, num);
}

export function substitutePivots(
  budget: Budget,
  pivots: readonly SingletonPivot[],
) {
  const { add, multiply, negate, divide } = budgetedArithmetic(budget);
  const point: Rational[] = Array(pivots.length);
  for (const { axis, occurrence } of pivots) {
    if (point[axis]) throw new Error("Repeated ordered pivot");
    let residual = occurrence.row.bound;
    let diagonal: Rational | undefined;
    cells(budget, occurrence, (other, coefficient) => {
      if (other === axis) {
        diagonal = coefficient;
        return;
      }
      const known = point[other];
      if (!known) throw new Error("Invalid ordered pivot dependency");
      if (known.numerator !== 0n)
        residual = add(residual, negate(multiply(coefficient, known)));
    });
    if (!diagonal) throw new Error("Missing ordered pivot coefficient");
    point[axis] = Object.freeze(
      dividePivot(budget, divide, residual, diagonal),
    );
  }
  return Object.freeze(point);
}
