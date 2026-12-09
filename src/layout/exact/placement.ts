import type { SourceMap } from "../../schema.js";
import { corresponds } from "../difference/correspondence.js";
import { keepCandidate, stopped } from "../difference/admission.js";
import { createBudget } from "../math/budget.js";
import { createInvocation, type Invocation } from "../math/invocation.js";
import type { RouteRefinement } from "../inspect-routes.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { compileMeasuredSource } from "../shadow/compile.js";
import { freezeMeasurement } from "../shadow/snapshot.js";
import { storage } from "../shadow/work.js";
import { exactSlice } from "./envelope.js";
import { checkLattice } from "./lattice.js";
import { checkMixed } from "./mixed.js";

type Limits = Parameters<typeof createBudget>[0];

const limits: Limits = {
  maxBits: 256,
  maxDimension: 12,
  storage: 12000,
  counters: {
    work: 60000,
    arithmetic: 15000,
    proofSteps: 1000,
    booleanNodes: 1000,
    allocatedSlots: 22000,
    admissionSteps: 100,
    branchVisits: 1,
  },
};

function check(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  budget: ReturnType<typeof createBudget>,
  owner: ReturnType<typeof storage>,
  slice: NonNullable<ReturnType<typeof exactSlice>>,
  auditAllowance: Parameters<typeof checkMixed>[3],
) {
  const snapshot = freezeMeasurement(
    source,
    problem,
    measurer,
    "exact-natural",
    undefined,
    owner,
  );
  const compiled = compileMeasuredSource(snapshot, owner);
  if (!corresponds(compiled, budget))
    return { kind: "no-correspondence" } as const;
  const outcome =
    slice.kind === "mixed"
      ? checkMixed(
          compiled.scope,
          budget,
          JSON.stringify([
            slice.node,
            source.direction === "right" ? "x" : "y",
          ]),
          auditAllowance,
        )
      : checkLattice(compiled.scope, budget);
  return { kind: "candidate", outcome, snapshot } as const;
}

export function prepareExact(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
  invocation: Invocation = createInvocation().invocation,
  budgetLimits: Limits = limits,
  auditAllowance?: Parameters<typeof checkMixed>[3],
) {
  const slice = exactSlice(source, problem, measurer, refinement);
  if (!slice)
    return { kind: "unsupported", reason: "source-envelope" } as const;
  return execute(
    source,
    problem,
    measurer,
    slice,
    invocation,
    budgetLimits,
    auditAllowance,
  );
}

function openAttempt(budgetLimits: Limits, invocation: Invocation) {
  const budget = createBudget(budgetLimits, invocation);
  const owner = storage(budget);
  const release = () => {
    budget.finish();
    owner.release();
  };
  return { budget, owner, release };
}

function execute(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  slice: NonNullable<ReturnType<typeof exactSlice>>,
  invocation: Invocation,
  budgetLimits: Limits,
  auditAllowance?: Parameters<typeof checkMixed>[3],
) {
  const { budget, owner, release } = openAttempt(budgetLimits, invocation);
  let kept = false;
  try {
    const checked = check(
      source,
      problem,
      measurer,
      budget,
      owner,
      slice,
      auditAllowance,
    );
    const outcome = ready(
      checked,
      budget,
      release,
      slice.kind,
      source.direction === "right" ? 0 : 1,
    );
    kept = "release" in outcome;
    return outcome;
  } catch (error) {
    return stopped(error);
  } finally {
    if (!kept) release();
  }
}

function ready(
  checked: ReturnType<typeof check>,
  budget: ReturnType<typeof createBudget>,
  release: () => void,
  slice: NonNullable<ReturnType<typeof exactSlice>>["kind"],
  axis: 0 | 1,
) {
  if (checked.kind !== "candidate") return checked;
  const { outcome, snapshot } = checked;
  if (outcome.kind === "grid-excluded") {
    return { ...outcome, release } as const;
  }
  if (outcome.kind !== "checked") return outcome;
  if (outcome.claim.expected.proposition === "empty")
    return { kind: "excluded", claim: outcome.claim, release } as const;
  return {
    ...keepCandidate(snapshot, outcome.claim, axis, budget, release),
    claim: outcome.claim,
    slice,
    objective: "objective" in outcome ? outcome.objective : undefined,
  };
}
