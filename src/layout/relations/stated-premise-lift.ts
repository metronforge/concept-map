import { useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { Formula, Occurrence } from "../math/formula.js";
import { laneGroupId, type CompiledSource } from "../shadow/compile.js";
import type { LinearRelation } from "../math/linear.js";
import { ORIGIN } from "./stated-model.js";
import type { Axis, RowOrigin } from "./stated-rows.js";

export type SelectionPremiseCheck = (
  occurrence: Occurrence,
  path: string,
) => boolean;

const scales = [
  { numerator: 1n, denominator: 1n },
  { numerator: -1n, denominator: 1n },
  { numerator: 1n, denominator: 2n },
  { numerator: -1n, denominator: 2n },
];

function matchingScale(
  occurrence: Occurrence,
  relation: "eq" | "le",
  coefficients: readonly bigint[],
  bound: bigint,
  weaken = false,
) {
  const row = occurrence.row;
  // Weakening selects an actual lane inequality, with its original bound.
  if (
    weaken &&
    (row.relation !== "le" ||
      row.bound.denominator !== 1n ||
      row.bound.numerator < bound)
  )
    return undefined;
  const right = weaken ? row.bound.numerator : bound;
  if (row.relation === "le" && relation === "eq") return undefined;
  return scales.find(
    ({ numerator, denominator }) =>
      (!weaken || (numerator === 1n && denominator === 1n)) &&
      (row.relation === "eq" || numerator > 0n) &&
      right * denominator * row.bound.denominator ===
        row.bound.numerator * numerator &&
      row.coefficients.every(
        (cell, i) =>
          coefficients[i]! * denominator * cell.denominator ===
          cell.numerator * numerator,
      ),
  );
}

function embed(
  axis: Axis,
  scratch: bigint[],
  row: LinearRelation,
  space: CompiledSource["model"]["space"],
) {
  scratch.fill(0n);
  for (const { variable, coefficient } of row.terms) {
    // The legacy auxiliary coordinate has value zero in this embedding.
    if (variable === ORIGIN) continue;
    const id = JSON.stringify([variable, axis]);
    const index = space.coordinates.findIndex(
      (coordinate) => coordinate.id === id,
    );
    if (index < 0) return false;
    scratch[index]! += BigInt(coefficient);
  }
  return true;
}

export function liftPremise(
  scope: CompiledSource["scope"],
  budget: Budget,
  axis: Axis,
  scratch: bigint[],
  row: LinearRelation,
  origin: RowOrigin | undefined,
  relation: "eq" | "le",
  checkSelection?: SelectionPremiseCheck,
) {
  if (!origin || origin.axis !== axis || origin.origin === "engine")
    return undefined;
  const lane = origin.origin === "structural";
  if (
    lane &&
    (origin.strength !== "required" ||
      origin.role !== "separation" ||
      relation !== "le")
  )
    return undefined;
  const { space, ledger } = scope.model;
  const work = scratch.length * (1 + row.terms.length) + ledger.groups.length;
  useBudget(() => budget.charge({ work }));
  if (!embed(axis, scratch, row, space)) return undefined;
  const identity = `${origin.path}:${axis}:${origin.role}`;
  const formula = premiseFormula(scope, origin, lane);
  if (formula?.kind !== "and") return undefined;
  return match(formula.children, {
    budget,
    relation,
    scratch,
    bound: BigInt(row.constant),
    lane,
    identity,
    preferred: origin.strength === "preferred",
    path: origin.path,
    checkSelection,
  });
}

function premiseFormula(
  scope: CompiledSource["scope"],
  origin: RowOrigin,
  lane: boolean,
) {
  return origin.strength === "preferred"
    ? scope.selection
    : scope.model.ledger.groups.find(
        ({ id }) => id === (lane ? laneGroupId : origin.path),
      )?.formula;
}

interface Match {
  budget: Budget;
  relation: "eq" | "le";
  scratch: bigint[];
  bound: bigint;
  lane: boolean;
  identity: string;
  preferred: boolean;
  path: string;
  checkSelection: SelectionPremiseCheck | undefined;
}

function match(children: readonly Formula[], options: Match) {
  const {
    budget,
    relation,
    scratch,
    bound,
    lane,
    identity,
    preferred,
    path,
    checkSelection,
  } = options;
  if (preferred && !checkSelection) return undefined;
  if (preferred) useBudget(() => budget.charge({ work: children.length }));
  for (const atom of children) {
    if (atom.kind !== "atom" || (!lane && atom.occurrence.origin !== identity))
      continue;
    useBudget(() => budget.charge({ work: 4 * (1 + scratch.length) }));
    const scale = matchingScale(
      atom.occurrence,
      relation,
      scratch,
      bound,
      lane,
    );
    if (scale && (!preferred || checkSelection?.(atom.occurrence, path)))
      return { occurrence: atom.occurrence, scale };
  }
}
