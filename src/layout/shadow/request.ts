import {
  consumeObservation,
  type takeObservedMeasurement,
} from "./observed-measurement.js";
import {
  differenceLimits,
  singletonLimits,
  type PlacementLimits,
} from "./placement-limits.js";
export {
  differenceLimits,
  singletonLimits,
  type PlacementLimits,
} from "./placement-limits.js";
import { measurementWidth } from "../width-identity.js";
import type { SourceMap } from "../../schema.js";
import {
  corresponds,
  correspondsRequired,
} from "../difference/correspondence.js";
import { appliesToProblem } from "../difference/correspondence-application.js";
import { exactSlice } from "../exact/envelope.js";
import { createBudget } from "../math/budget.js";
import type { Invocation } from "../math/invocation.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { compileMeasuredSource } from "./compile.js";
import { freezeMeasurement } from "./snapshot.js";
import {
  measuredStorage,
  snapshotObjectiveInput,
  type ObjectiveInput,
  type ObjectiveLease,
} from "./objective-input.js";
import { admit, storage } from "./work.js";

export type PlacementProfile = "difference" | "singleton" | "stated";

const labels: Readonly<Record<PlacementProfile, string>> = {
  difference: "difference-natural",
  singleton: "exact-natural",
  stated: "stated-source",
};
const issued = new WeakMap<object, ObjectiveLease>();
export const noSourceCorrespondence = Object.freeze({
  kind: "no-correspondence",
} as const);

function qualify(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  budget: ReturnType<typeof createBudget>,
  owner: ReturnType<typeof storage>,
  profile: PlacementProfile,
  observed?: ReturnType<typeof takeObservedMeasurement>,
) {
  const slice =
    profile === "singleton" ? exactSlice(source, problem, measurer) : undefined;
  if (profile === "singleton" && !slice) throw noSourceCorrespondence;
  admit(() => budget.checkDimension(2 * problem.nodes.length));
  if (profile === "stated")
    admit(() => budget.charge({ work: source.layout?.hints.length ?? 0 }));
  const snapshot = freezeMeasurement(
    source,
    problem,
    observed?.replay() ?? measurer,
    labels[profile],
    observed ? observed.widthEm : measurementWidth(measurer),
    owner,
  );
  observed?.releaseSamples();
  const compiled = compileMeasuredSource(snapshot, owner);
  const matches = profile === "stated" ? correspondsRequired : corresponds;
  if (
    !matches(compiled, budget) ||
    !appliesToProblem(compiled, problem, budget)
  )
    throw noSourceCorrespondence;
  return { compiled, slice };
}

function issue<
  const T extends {
    profile: PlacementProfile;
    owner: ReturnType<typeof storage>;
  },
>(
  value: T,
  { problem, lease }: { problem: LayoutProblem; lease: ObjectiveLease },
): Readonly<T> {
  if (value.profile === "stated")
    lease.ingress = {
      problem,
      objective: snapshotObjectiveInput(problem, value.owner),
    };
  issued.set(value, lease);
  return Object.freeze(value);
}

function releaseMeasuredRequest(
  owner: ReturnType<typeof storage>,
  budget: ReturnType<typeof createBudget>,
  observed?: ReturnType<typeof takeObservedMeasurement>,
) {
  observed?.releaseSamples();
  owner.release();
  budget.finish();
}

/** Both exact and fallback producers borrow this one qualified measured request. */
export function openMeasuredPlacement(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  invocation: Invocation,
  profile: PlacementProfile,
  limits = profile === "singleton" ? singletonLimits : differenceLimits,
  observed?: ReturnType<typeof takeObservedMeasurement>,
) {
  if (observed) consumeObservation(observed, source, problem, measurer);
  const budget = observed?.budget ?? createBudget(limits, invocation);
  const { lease, owner } = measuredStorage(budget);
  const release = () => releaseMeasuredRequest(owner, budget, observed);
  try {
    const { compiled, slice } = qualify(
      source,
      problem,
      measurer,
      budget,
      owner,
      profile,
      observed,
    );
    return issue(
      {
        compiled,
        budget,
        owner,
        release,
        profile,
        rank: source.direction === "right" ? 0 : 1,
        slice,
      },
      { problem, lease },
    );
  } catch (error) {
    release();
    throw error;
  }
}

export type MeasuredPlacement = ReturnType<typeof openMeasuredPlacement>;

export function requireMeasuredPlacement(
  request: MeasuredPlacement,
  profile: PlacementProfile,
) {
  if (
    !issued.has(request) ||
    request.profile !== profile ||
    request.budget.snapshot().closed
  )
    throw new TypeError(
      "Expected a live qualified measured placement for this profile",
    );
}

function liveObjectiveIngress(request: MeasuredPlacement) {
  const lease = issued.get(request);
  if (!lease) return;
  if (request.budget.snapshot().closed) lease.ingress = undefined;
  return lease.ingress;
}

export function hasMeasuredObjective(request: MeasuredPlacement): boolean {
  return liveObjectiveIngress(request) !== undefined;
}

/** Match the measured ingress, not a structurally similar or stale problem. */
export function measuredObjectiveInput(
  request: MeasuredPlacement,
  problem: LayoutProblem,
): ObjectiveInput | undefined {
  const ingress = liveObjectiveIngress(request);
  return ingress?.problem === problem ? ingress.objective : undefined;
}
