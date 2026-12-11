import { correspondsSelectionPremise } from "../difference/correspondence-selection.js";
import { replayStop } from "../math/proof-work.js";
import { requireScope, type Scope } from "../math/scope.js";
import {
  liftPremise,
  type SelectionPremiseCheck,
} from "./stated-premise-lift.js";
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
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import type { MixedFarkasWitness } from "../math/mixed-rows.js";
import type { Rational } from "../math/rational.js";
import { visitProposalPremises } from "./stated-exclusion-premises.js";
import type { AxisModel } from "./stated-model.js";
import type { Axis } from "./stated-rows.js";

interface Term {
  occurrence: Occurrence;
  weight: Rational;
}

function transport(
  scope: CompiledSource["scope"],
  budget: Budget,
  axis: Axis,
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
  checkSelection?: SelectionPremiseCheck,
) {
  const dimension = scope.model.space.coordinates.length;
  const { anchors, relations } = model.system;
  const count = 2 * (anchors.length + relations.length) + model.rows.length;
  useBudget(() => budget.charge({ work: 4 * count + dimension }));
  const lease = allocation(budget, BigInt(dimension + 12 * count + 1));
  try {
    return replayAxisProof(scope, budget, axis, model, proof, checkSelection);
  } catch (error) {
    if (replayStop(error)) return false;
    throw error;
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
  checkSelection?: SelectionPremiseCheck,
) {
  const scratch = Array<bigint>(scope.model.space.coordinates.length).fill(0n);
  const terms: Term[] = [];
  const { multiply } = budgetedArithmetic(budget);
  if (
    !visitProposalPremises(model, proof, (row, origin, relation, weight) => {
      const mapped = liftPremise(
        scope,
        budget,
        axis,
        scratch,
        row,
        origin,
        relation,
        checkSelection,
      );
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

/** Replay only on the intended cumulative authored selection. A checked
 * exclusion applies to this exact scope and domain, never to the base model. */
export function verifySelectionExclusion(
  compilation: CompiledSource,
  selection: Scope,
  budget: Budget,
  axis: Axis,
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
): boolean {
  requireCompiledSource(compilation);
  requireScope(selection);
  const { branch, domain, selection: formula } = selection;
  if (
    selection.model !== compilation.model ||
    domain !== compilation.scope.domain ||
    branch.kind !== "true" ||
    formula.kind !== "and" ||
    !formula.children.length
  )
    return false;
  return (
    account(() => {
      useBudget(() => budget.charge({ work: formula.children.length }));
      if (!formula.children.every(({ kind }) => kind === "atom")) return false;
      return transport(
        selection,
        budget,
        axis,
        model,
        proof,
        (occurrence, path) =>
          correspondsSelectionPremise(compilation, occurrence, path, budget),
      );
    }) === true
  );
}
