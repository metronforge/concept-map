import type { StatedInput } from "./stated-types.js";
import {
  account,
  allocation,
  budgetedArithmetic,
  useBudget,
} from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import { withConditionalAssumptions, type Scope } from "../math/scope.js";
import { mixedInput } from "./mixed-input.js";
import type { MixedPlacement } from "./mixed-place.js";
import { ratio } from "./rational.js";
import { exactTicks } from "./space.js";
import { visitProposalPremises } from "./stated-exclusion-premises.js";
import type { AxisModel } from "./stated-model.js";
import {
  liftPremise,
  type SelectionPremiseCheck,
} from "./stated-premise-lift.js";
import type { Axis } from "./stated-rows.js";
import type { RelationGraph } from "./types.js";
import {
  branchRows,
  conditional,
  coordinates,
  matchConditional,
  premises,
} from "./stated-conditional-rows.js";

interface Attempt {
  parent: Scope;
  budget: Budget;
  axis: Axis;
  model: AxisModel;
  graph: RelationGraph;
  shift: bigint;
  selection?: SelectionPremiseCheck;
}

type BindPremise = Parameters<typeof visitProposalPremises>[2];
function premiseBinder(attempt: Attempt, scope: Scope) {
  const { budget, axis, shift, selection } = attempt;
  const dimension = scope.model.space.coordinates.length;
  const address = coordinates(scope);
  const atoms = branchRows(scope);
  const scratch = Array<bigint>(dimension).fill(0n);
  return (
    row: Parameters<BindPremise>[0],
    origin: Parameters<BindPremise>[1],
    relation: Parameters<BindPremise>[2],
    id: Parameters<BindPremise>[4],
  ) =>
    conditional(attempt.model, origin, id)
      ? matchConditional(
          row,
          relation,
          axis,
          dimension,
          address,
          shift,
          atoms,
          budget,
        )
      : liftPremise(
          scope,
          budget,
          axis,
          scratch,
          row,
          origin,
          relation,
          selection,
        );
}

function replayTerms(
  attempt: Attempt,
  scope: Scope,
  proof: Extract<MixedPlacement, { status: "contradictory" }>["proof"],
) {
  const { budget, model } = attempt;
  const bind = premiseBinder(attempt, scope);
  const { multiply } = budgetedArithmetic(budget);
  const terms: { occurrence: Occurrence; weight: ReturnType<typeof ratio> }[] =
    [];
  return visitProposalPremises(
    model,
    proof,
    (row, origin, relation, weight, id) => {
      const match = bind(row, origin, relation, id);
      if (!match) return false;
      terms.push({
        occurrence: match.occurrence,
        weight: multiply(weight, match.scale),
      });
      return true;
    },
  )
    ? terms
    : undefined;
}

function replay(attempt: Attempt, scope: Scope, result: MixedPlacement) {
  if (result.status !== "contradictory") return false;
  const terms = replayTerms(attempt, scope, result.proof);
  if (!terms) return false;
  const { budget } = attempt;
  const checked = verify(
    expectProof(scope, "empty"),
    { scope, rule: "linear", terms },
    budget,
  );
  if (checked.kind !== "checked") return false;
  checked.claim.release();
  return true;
}

function tryAttempt(attempt: Attempt, result: MixedPlacement) {
  const { parent, budget, axis, graph, model, shift } = attempt;
  const dimension = parent.model.space.coordinates.length;
  const slots = BigInt(graph.edges.length + 1) * (2n * BigInt(dimension) + 12n);
  const scopeLease = allocation(budget, slots);
  try {
    useBudget(() => budget.charge({ work: Number(slots) }));
    const input = premises(
      graph,
      model,
      axis,
      dimension,
      coordinates(parent),
      shift,
    );
    if (!input?.occurrences.length) return false;
    const scope = withConditionalAssumptions(parent, input, Number(slots));
    return replay(attempt, scope, result);
  } finally {
    scopeLease.release();
  }
}

/** Qualify a failed engine retry at its actual conditional scope. Unresolved
 * evidence retains the candidate-local retry and contributes no paths. */
export function conditionalAxis(
  parent: Scope,
  budget: Budget,
  selection?: SelectionPremiseCheck,
): NonNullable<StatedInput["conditionalAxis"]> {
  return (axis, model, frame, result) => {
    const shift = exactTicks(frame?.[axis === "x" ? 0 : 1] ?? 0);
    if (shift === undefined) return false;
    const { graph } = mixedInput(model.system, model.rows);
    const attempt = account(() =>
      tryAttempt(
        { parent, budget, axis, graph, model, shift, selection },
        result,
      ),
    );
    return attempt === true;
  };
}
