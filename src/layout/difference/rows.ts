import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import { requireScope, type Scope } from "../math/scope.js";
import { admit } from "../shadow/work.js";

export interface Difference {
  readonly from: number;
  readonly to: number;
  readonly bound: bigint;
  readonly scale: bigint;
  readonly occurrence: Occurrence;
}

function safe(value: bigint) {
  return BigInt.asIntN(54, value) === value;
}

export function difference(
  occurrence: Occurrence,
  bounded = false,
): Difference | undefined {
  const { coefficients, bound } = occurrence.row;
  let from = 0,
    to = 0,
    scale = 0n;
  for (const [i, { numerator, denominator }] of coefficients.entries()) {
    if (denominator !== 1n) return undefined;
    if (numerator === 0n) continue;
    if (numerator > 0n) {
      if (from) return undefined;
      from = i + 1;
    } else {
      if (to) return undefined;
      to = i + 1;
    }
    if (bounded && !safe(numerator)) return undefined;
    const magnitude = numerator < 0n ? -numerator : numerator;
    if (scale !== 0n && scale !== magnitude) return undefined;
    scale = magnitude;
  }
  if (
    scale === 0n ||
    bound.denominator !== 1n ||
    (bounded && !safe(bound.numerator)) ||
    bound.numerator % scale !== 0n
  )
    return undefined;
  const amount = bound.numerator / scale;
  if (!bounded && !Number.isSafeInteger(Number(amount))) return undefined;
  return { from, to, bound: amount, scale, occurrence };
}

function applicableConjunction(scope: Scope) {
  return (
    scope.branch.kind === "true" &&
    scope.selection.kind === "true" &&
    scope.domain.kind === "grid" &&
    scope.domain.step.numerator === 1n &&
    scope.domain.step.denominator === 1n &&
    scope.model.ledger.groups.every(
      ({ formula }) =>
        formula.kind === "and" &&
        formula.children.every((child) => child.kind === "atom"),
    )
  );
}

export function admitDifferenceScope(scope: Scope, budget: Budget) {
  requireScope(scope);
  const { ledger, space } = scope.model;
  const count = space.coordinates.length;
  admit(() => budget.checkDimension(count));
  admit(() =>
    budget.charge({
      work: ledger.groups.length + ledger.occurrences.length * (count + 1),
    }),
  );
  return applicableConjunction(scope);
}
