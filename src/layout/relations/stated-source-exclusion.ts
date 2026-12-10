import {
  account,
  allocation,
  budgetedArithmetic,
  useBudget,
} from "../math/affine-account.js";
import { checkGridObstruction } from "../math/grid-obstruction.js";
import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import {
  laneGroupId,
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import type { LinearRelation } from "./linear.js";
import type { MixedFarkasWitness } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { visitProposalPremises } from "./stated-exclusion-premises.js";
import { ORIGIN, type AxisModel } from "./stated-model.js";
import type { Axis, RowOrigin } from "./stated-rows.js";

interface Term {
  occurrence: Occurrence;
  weight: Rational;
}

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

function lift(
  scope: CompiledSource["scope"],
  budget: Budget,
  axis: Axis,
  scratch: bigint[],
  row: LinearRelation,
  origin: RowOrigin | undefined,
  relation: "eq" | "le",
) {
  if (!origin || origin.strength !== "required" || origin.axis !== axis)
    return undefined;
  const lane = origin.origin === "structural";
  if (
    origin.origin === "engine" ||
    (lane && (origin.role !== "separation" || relation !== "le"))
  )
    return undefined;
  const { space, ledger } = scope.model;
  const work = scratch.length * (1 + row.terms.length) + ledger.groups.length;
  useBudget(() => budget.charge({ work }));
  if (!embed(axis, scratch, row, space)) return undefined;
  const path = lane ? laneGroupId : origin.path;
  const group = ledger.groups.find(({ id }) => id === path);
  if (group?.formula.kind !== "and") return undefined;
  const bound = BigInt(row.constant);
  const identity = `${origin.path}:${axis}:${origin.role}`;
  for (const atom of group.formula.children) {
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
    if (scale) return { occurrence: atom.occurrence, scale };
  }
}

function transport(
  scope: CompiledSource["scope"],
  budget: Budget,
  axis: Axis,
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
) {
  const dimension = scope.model.space.coordinates.length;
  const { anchors, relations } = model.system;
  const count = 2 * (anchors.length + relations.length) + model.rows.length;
  useBudget(() => budget.charge({ work: 4 * count + dimension }));
  const lease = allocation(budget, BigInt(dimension + 12 * count + 1));
  try {
    return replayAxisProof(scope, budget, axis, model, proof);
  } finally {
    lease.release();
  }
}

function replayAxisProof(
  scope: CompiledSource["scope"],
  budget: Budget,
  axis: Axis,
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
) {
  const scratch = Array<bigint>(scope.model.space.coordinates.length).fill(0n);
  const terms: Term[] = [];
  const { multiply } = budgetedArithmetic(budget);
  if (
    !visitProposalPremises(model, proof, (row, origin, relation, weight) => {
      const mapped = lift(scope, budget, axis, scratch, row, origin, relation);
      if (!mapped) return false;
      const { occurrence, scale } = mapped;
      terms.push({ occurrence, weight: multiply(weight, scale) });
      return true;
    })
  )
    return false;
  if (Array.isArray(proof)) return checkGridObstruction(scope, terms, budget);
  const checked = verify(
    expectProof(scope, "empty"),
    { scope, rule: "linear", terms },
    budget,
  );
  if (checked.kind !== "checked") return false;
  checked.claim.release();
  return true;
}

/** Transport a legacy axis proposal, then replay on the original measured
 * 2D scope. A matching coefficient without source path, role or axis fails. */
export function verifySourceExclusion(
  compilation: CompiledSource,
  budget: Budget,
  axis: Axis,
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
): boolean {
  requireCompiledSource(compilation);
  return (
    account(() => transport(compilation.scope, budget, axis, model, proof)) ===
    true
  );
}
