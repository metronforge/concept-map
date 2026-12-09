import type { Budget, StorageLease } from "./budget.js";
import type { Formula, Occurrence } from "./formula.js";
import type { GridArithmetic } from "./grid-arithmetic.js";
import { admit } from "./proof-work.js";
import type { Scope } from "./scope.js";
import type { ExactRational } from "./values.js";

type Source = Readonly<{
  part: "mandatory" | "branch" | "selection";
  group?: string;
}>;

export interface GridPremise {
  readonly source: Source;
  readonly occurrence: Occurrence;
}

function conjuncts(
  budget: Budget,
  root: Formula,
  take: (occurrence: Occurrence) => void,
): void {
  const pending: { formula: Formula; lease: StorageLease }[] = [];
  const push = (formula: Formula) =>
    pending.push({ formula, lease: admit(() => budget.allocate(1)) });
  push(root);
  try {
    for (let item = pending.pop(); item; item = pending.pop()) {
      item.lease.release();
      admit(() => budget.charge({ booleanNodes: 1 }));
      if (
        item.formula.kind === "atom" &&
        item.formula.occurrence.row.relation === "eq"
      )
        take(item.formula.occurrence);
      if (item.formula.kind === "and")
        for (let i = item.formula.children.length - 1; i >= 0; i--)
          push(item.formula.children[i]!);
    }
  } finally {
    for (const item of pending) item.lease.release();
  }
}

/** An OR's individual equalities are not entailed. Residual predicates stay
 * in the authoritative scope and must still be checked on lifted witnesses. */
export function gridPremises(
  scope: Scope,
  budget: Budget,
  retain: (slots: number) => void,
): GridPremise[] {
  const rows: GridPremise[] = [];
  const take = (formula: Formula, source: Source) =>
    conjuncts(budget, formula, (occurrence) => {
      retain(2);
      rows.push(Object.freeze({ source: Object.freeze(source), occurrence }));
    });
  for (const group of scope.model.ledger.groups)
    take(group.formula, { part: "mandatory", group: group.id });
  take(scope.branch, { part: "branch" });
  take(scope.selection, { part: "selection" });
  return rows;
}

export interface IntegerEquation {
  readonly cells: readonly bigint[];
  readonly bound: bigint;
  readonly scale: bigint;
}

/** In tick coordinates x = step*y, clear denominators per equality. */
export function inTicks(
  premise: GridPremise,
  step: ExactRational,
  op: GridArithmetic,
): IntegerEquation {
  const { bound, coefficients } = premise.occurrence.row;
  const ticks = coefficients.map((value) => op.product(value, step));
  const scale = ticks.reduce(
    (value, cell) => op.int.multiply(value, cell.denominator),
    bound.denominator,
  );
  const clear = (value: ExactRational) =>
    op.int.multiply(value.numerator, op.int.divide(scale, value.denominator));
  return { cells: ticks.map(clear), bound: clear(bound), scale };
}

function sameRational(left: ExactRational, right: ExactRational): boolean {
  return (
    left.numerator === right.numerator && left.denominator === right.denominator
  );
}

/** Rebinding is based on re-extracted entailed equalities, not revision labels,
 * row text alone or old proof identities. This does not transport receipts. */
export function sameGridPremise(
  budget: Budget,
  left: GridPremise,
  right: GridPremise,
): boolean {
  const a = left.occurrence;
  const b = right.occurrence;
  admit(() => budget.charge({ work: a.row.coefficients.length + 1 }));
  return (
    left.source.part === right.source.part &&
    left.source.group === right.source.group &&
    a.id === b.id &&
    a.origin === b.origin &&
    sameRational(a.row.bound, b.row.bound) &&
    a.row.coefficients.every((value, i) =>
      sameRational(value, b.row.coefficients[i]!),
    )
  );
}

/** Replay the row's change of units by cross multiplication against its
 * original coefficients. Check normalization independently of its producer. */
export function checkTickEquation(
  premise: GridPremise,
  step: ExactRational,
  equation: IntegerEquation,
  op: GridArithmetic,
): boolean {
  const { coefficients, bound } = premise.occurrence.row;
  const { multiply: mul } = op.int;
  if (equation.scale <= 0n || equation.cells.length !== coefficients.length)
    return false;
  return (
    mul(equation.bound, bound.denominator) ===
      mul(equation.scale, bound.numerator) &&
    coefficients.every(
      (value, i) =>
        mul(mul(equation.cells[i]!, value.denominator), step.denominator) ===
        mul(mul(equation.scale, value.numerator), step.numerator),
    )
  );
}
