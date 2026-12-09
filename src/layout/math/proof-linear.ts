import { add, multiply, ratio, type Rational } from "../relations/rational.js";
import type { Budget, StorageLease } from "./budget.js";
import type { Formula, Occurrence } from "./formula.js";
import { array, arrayLength, field, record } from "./input.js";
import { readScalar } from "./proof-membership.js";
import type { Evidence, Retain, WeightedPremise } from "./proof-receipt.js";
import { admit, arithmetic } from "./proof-work.js";
import type { Scope } from "./scope.js";

/** Resolve by issued occurrence identity and only through conjunctive paths. */
function contains(budget: Budget, root: Formula, target: unknown): boolean {
  const stack: { node: Formula; lease: StorageLease }[] = [];
  let node: Formula | undefined = root;
  try {
    while (node) {
      admit(() => budget.charge({ booleanNodes: 1 }));
      if (node.kind === "atom" && node.occurrence === target) return true;
      if (node.kind === "and") {
        for (const child of node.children)
          stack.push({ node: child, lease: admit(() => budget.allocate(1)) });
      }
      const next = stack.pop();
      next?.lease.release();
      node = next?.node;
    }
    return false;
  } finally {
    for (const pending of stack) pending.lease.release();
  }
}

export function applicable(
  budget: Budget,
  scope: Scope,
  target: Occurrence,
  alternative?: Formula,
) {
  return (
    scope.model.ledger.groups.some(({ formula }) =>
      contains(budget, formula, target),
    ) ||
    contains(budget, scope.branch, target) ||
    contains(budget, scope.selection, target) ||
    (alternative !== undefined && contains(budget, alternative, target))
  );
}

function addWeighted(
  budget: Budget,
  sum: Rational,
  row: Rational,
  weight: Rational,
) {
  arithmetic(budget, [sum, row, weight], 3, 1);
  return add(sum, multiply(row, weight));
}

function premise(
  budget: Budget,
  scope: Scope,
  raw: unknown,
  retain: Retain,
  alternative?: Formula,
) {
  const term = record(raw);
  const occurrence = field(term, "occurrence") as Occurrence;
  if (!applicable(budget, scope, occurrence, alternative)) return undefined;
  retain(2);
  const weight = readScalar(budget, field(term, "weight"));
  if (occurrence.row.relation === "le" && weight.numerator < 0n)
    return undefined;
  return Object.freeze({ occurrence, weight });
}

/** Replay exact sums of original premises. The rule supplies its own conclusion. */
export function replayCombination(
  budget: Budget,
  scope: Scope,
  raw: unknown,
  retain: Retain,
  accepts: (vector: readonly Rational[], bound: Rational) => boolean,
  alternative?: Formula,
): Evidence | undefined {
  const terms = array(raw);
  const length = arrayLength(terms);
  const dimension = scope.model.space.coordinates.length;
  admit(() => budget.checkDimension(dimension));
  const lease = admit(() => budget.allocate(dimension + 1));
  try {
    const vector = Array.from({ length: dimension }, () => ratio(0n));
    let bound = ratio(0n);
    const premises: WeightedPremise[] = [];
    for (let i = 0; i < length; i++) {
      admit(() => budget.charge({ proofSteps: 1 }));
      const term = premise(budget, scope, field(terms, i), retain, alternative);
      if (!term) return undefined;
      premises.push(term);
      const {
        occurrence: { row },
        weight,
      } = term;
      bound = addWeighted(budget, bound, row.bound, weight);
      for (const [axis, coefficient] of row.coefficients.entries())
        vector[axis] = addWeighted(budget, vector[axis]!, coefficient, weight);
    }
    if (!accepts(vector, bound)) return undefined;
    return Object.freeze({
      kind: "linear",
      terms: Object.freeze(premises),
      alternative,
    });
  } finally {
    lease.release();
  }
}

/** Refute the scope with a direct exact combination of applicable rows. */
export function replayLinear(
  budget: Budget,
  scope: Scope,
  raw: unknown,
  retain: Retain,
  alternative?: Formula,
): Evidence | undefined {
  return replayCombination(
    budget,
    scope,
    raw,
    retain,
    (vector, bound) =>
      bound.numerator < 0n && vector.every((value) => value.numerator === 0n),
    alternative,
  );
}
