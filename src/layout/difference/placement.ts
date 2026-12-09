import type { SourceMap } from "../../schema.js";
import { createBudget, type Budget } from "../math/budget.js";
import { createInvocation, type Invocation } from "../math/invocation.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { compileMeasuredSource } from "../shadow/compile.js";
import {
  freezeMeasurement,
  type MeasuredRevision,
} from "../shadow/snapshot.js";
import { admit, storage } from "../shadow/work.js";
import { keepCandidate, stopped } from "./admission.js";
import { corresponds } from "./correspondence.js";
import { proposeFixedDifference } from "./fixed.js";

type Limits = Parameters<typeof createBudget>[0];

const defaultLimits: Limits = {
  maxBits: 128,
  maxDimension: 24,
  storage: 12000,
  counters: {
    work: 45000,
    arithmetic: 18000,
    proofSteps: 3000,
    booleanNodes: 3000,
    allocatedSlots: 32000,
    admissionSteps: 100,
  },
};

function checkDifference(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  budget: Budget,
  owner: ReturnType<typeof storage>,
) {
  admit(() => budget.checkDimension(2 * problem.nodes.length));
  const snapshot = freezeMeasurement(
    source,
    problem,
    measurer,
    "difference-natural",
    undefined,
    owner,
  );
  const compiled = compileMeasuredSource(snapshot, owner);
  if (!corresponds(compiled, budget))
    return { kind: "no-correspondence" } as const;
  const derived = proposeFixedDifference(compiled.scope, budget, owner);
  if (!derived)
    return { kind: "unsupported", reason: "difference-rows" } as const;
  try {
    const outcome = verify(
      expectProof(compiled.scope, derived.proposition),
      derived.proof,
      budget,
    );
    if (outcome.kind !== "checked") return outcome;
    return {
      kind: "candidate",
      outcome,
      snapshot,
      proposition: derived.proposition,
    } as const;
  } finally {
    derived.release();
  }
}

/** Run once on the actual measured problem before the engine. Failed
 * qualification delegates to the unchanged legacy path. */
export function prepareDifference(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  invocation: Invocation = createInvocation().invocation,
  limits: Limits = defaultLimits,
) {
  const budget = createBudget(limits, invocation);
  const owner = storage(budget);
  let kept = false;
  const release = () => {
    budget.finish();
    owner.release();
  };
  try {
    const prepared = checkDifference(source, problem, measurer, budget, owner);
    if (prepared.kind !== "candidate") return prepared;
    const { outcome, snapshot, proposition } = prepared;
    kept = true;
    if (proposition === "empty") {
      return Object.freeze({
        kind: "excluded" as const,
        claim: outcome.claim,
        release,
      });
    }
    return keepCandidate(
      snapshot,
      outcome.claim,
      source.direction === "right" ? 0 : 1,
      budget,
      release,
    );
  } catch (error) {
    return stopped(error);
  } finally {
    if (!kept) release();
  }
}
