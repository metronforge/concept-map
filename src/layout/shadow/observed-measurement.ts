import type { SourceMap } from "../../schema.js";
import type { ObserveSourceMeasurement } from "../build-problem.js";
import { createBudget, type Budget } from "../math/budget.js";
import { createInvocation } from "../math/invocation.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { captureSamples } from "./snapshot.js";
import { storage } from "./work.js";
import { differenceLimits } from "./placement-limits.js";

interface Observation {
  readonly source: SourceMap;
  readonly measurer: Measurer;
  readonly replay: () => Measurer;
  readonly budget: Budget;
  readonly widthEm: number | undefined;
  readonly releaseSamples: () => void;
  readonly attachments: readonly (readonly [string, number, number])[];
}

const observed = new WeakMap<LayoutProblem, Observation>();
const taken = new WeakMap<Observation, LayoutProblem>();

function record(sample: () => void, release: () => void): boolean {
  try {
    sample();
    return true;
  } catch {
    release();
    return false;
  }
}

type Observed = (problem: LayoutProblem, sample: Observation) => void;

function publishObservation(
  onObserve: Observed,
  sample: Omit<Observation, "attachments">,
  owner: ReturnType<typeof storage>,
  problem: LayoutProblem,
) {
  owner.reserve(3 * problem.nodes.length + 1);
  const attachments = Object.freeze(
    problem.nodes.map(({ id, width, height }) =>
      Object.freeze([id, width, height] as const),
    ),
  );
  onObserve(problem, Object.freeze({ ...sample, attachments }));
}

function observationInput(
  source: SourceMap,
  measurer: Measurer,
  widthEm: number | undefined,
) {
  const budget = createBudget(differenceLimits, createInvocation().invocation);
  const owner = storage(budget);
  const samples = captureSamples(measurer, owner);
  const sample = {
    source,
    measurer,
    widthEm,
    budget,
    replay: samples.replay,
    releaseSamples: owner.release,
  };
  return { sample, samples, owner, budget };
}

function sourceTap(onObserve: Observed): ObserveSourceMeasurement {
  return (source, measurer, widthEm, measure) => {
    const { sample, samples, owner, budget } = observationInput(
      source,
      measurer,
      widthEm,
    );
    let usable = true;
    let retained = false;
    return {
      measure(text, style) {
        const size = measure(text, style);
        if (usable)
          usable = record(
            () => samples.record(text, style, size),
            owner.release,
          );
        return size;
      },
      observed(problem) {
        retained =
          usable &&
          record(
            () => publishObservation(onObserve, sample, owner, problem),
            owner.release,
          );
      },
      dispose() {
        if (!retained) {
          owner.release();
          budget.finish();
        }
      },
    };
  };
}

/** Retain precisely the host values read by this graph construction. */
export function observeLiveSource() {
  let active: Observation | undefined;
  let ingress: LayoutProblem | undefined;
  return {
    observe: sourceTap((problem, sample) => {
      active = sample;
      ingress = problem;
      observed.set(problem, sample);
    }),
    release() {
      if (ingress) observed.delete(ingress);
      active?.releaseSamples();
      active?.budget.finish();
      active = undefined;
      ingress = undefined;
    },
  };
}

export function takeObservedMeasurement(
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
) {
  const value = observed.get(problem);
  if (!value || value.source !== source || value.measurer !== measurer) return;
  taken.set(value, problem);
  observed.delete(problem);
  return value;
}

export function consumeObservation(
  observation: Observation,
  source: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
): void {
  if (
    taken.get(observation) !== problem ||
    observation.source !== source ||
    observation.measurer !== measurer ||
    observation.budget.snapshot().closed ||
    !sameAttachments(observation, problem)
  )
    throw new TypeError("Expected the live observation of this source graph");
  taken.delete(observation);
}

function sameAttachments(observation: Observation, { nodes }: LayoutProblem) {
  const { attachments } = observation;
  return (
    nodes.length === attachments.length &&
    attachments.every(
      ([id, width, height], i) =>
        nodes[i]?.id === id &&
        nodes[i]!.width === width &&
        nodes[i]!.height === height,
    )
  );
}
