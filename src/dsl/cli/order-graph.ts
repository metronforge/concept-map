import {
  executionOrder,
  type FlatScenario,
  type FlatStep,
  type Order,
} from "../lanes.js";
import { DslScenarioError } from "../errors.js";

interface Graph {
  needs: number[][];
  peers(index: number): readonly number[];
  earlier(index: number): readonly number[];
}

function laneWaits(
  scenario: FlatScenario,
  lanes: readonly Order[],
  needs: number[][],
  peerGroups: Map<number, () => number[]>,
  laneByStep: Map<number, readonly number[]>,
): void {
  const direct = lanes.map((lane) =>
    lane.filter((item) => typeof item === "number"),
  );
  for (const lane of direct)
    for (const step of lane) laneByStep.set(step, lane);
  const indices = direct.flat();
  const byLabel = new Map<string, number[]>();
  for (const index of indices) {
    const label = scenario.steps[index]!.label;
    const matches = byLabel.get(label) ?? [];
    matches.push(index);
    byLabel.set(label, matches);
  }
  for (const index of indices) {
    const step = scenario.steps[index]!;
    for (const label of step.after ?? [])
      needs[index]!.push(byLabel.get(label)![0]!);
    peerGroups.set(index, () =>
      indices.filter((other) => {
        const target = scenario.steps[other]!;
        return (
          target.lane !== step.lane && byLabel.get(target.label)!.length === 1
        );
      }),
    );
  }
}

/** Build edges only between the end and start frontiers of serial items. */
export function orderGraph(scenario: FlatScenario): Graph {
  const needs = scenario.steps.map((): number[] => []);
  const peerGroups = new Map<number, () => number[]>();
  const laneByStep = new Map<number, readonly number[]>();
  function sequence(order: Order, before: number[]): number[] {
    for (const item of order) {
      if (typeof item === "number") {
        needs[item]!.push(...before);
        before = [item];
      } else {
        laneWaits(scenario, item.lanes, needs, peerGroups, laneByStep);
        before = item.lanes.flatMap((lane) => sequence(lane, before));
      }
    }
    return before;
  }

  sequence(scenario.order ?? scenario.steps.map((_, index) => index), []);
  return {
    needs,
    peers: (index) => peerGroups.get(index)?.() ?? [],
    earlier: (index) =>
      laneByStep
        .get(index)
        ?.filter((step) => step < index)
        .reverse() ?? [],
  };
}

/** Whether the lanes and `after` allow another order than the one that runs. */
export function severalOrders(scenario: FlatScenario): boolean {
  const { needs } = orderGraph(scenario);
  const indices = new Map(scenario.steps.map((step, index) => [step, index]));
  let last: FlatStep | undefined;
  for (const step of executionOrder(scenario)) {
    // An order is the only one if each step waits for the one before it.
    if (last?.lane !== undefined && step.lane !== undefined)
      if (!needs[indices.get(step)!]!.includes(indices.get(last)!)) return true;
    last = step;
  }
  return false;
}

function shownPositions(scenario: FlatScenario): Map<number, number> {
  const stepIds = new Map(scenario.steps.map((step, index) => [step, index]));
  const shown = new Map<number, number>();
  try {
    for (const step of executionOrder(scenario))
      shown.set(stepIds.get(step)!, shown.size);
  } catch (error) {
    if (!(error instanceof DslScenarioError)) throw error;
  }
  return shown;
}

export function* afterCandidates(
  scenario: FlatScenario,
  graph: Graph,
  order: readonly number[],
  failingStep?: number,
): Generator<{ step: number; prerequisite: number }> {
  const shown = shownPositions(scenario);
  const prefix = new Map(order.map((step, index) => [step, index]));
  const steps =
    failingStep === undefined
      ? order
      : [failingStep, ...graph.earlier(failingStep)];
  for (const step of steps) {
    const position = prefix.get(step);
    if (position === undefined) continue;
    const choices = graph
      .peers(step)
      .filter((peer) => (prefix.get(peer) ?? Infinity) > position);
    const rank = shown.get(step) ?? Infinity;
    // Nearest displayed predecessor first. Later or unshown steps can still repair a failure.
    choices.sort((a, b) => {
      const left = shown.get(a) ?? Infinity;
      const right = shown.get(b) ?? Infinity;
      return left < rank
        ? right < rank
          ? right - left
          : -1
        : right < rank
          ? 1
          : left === right
            ? a - b
            : left - right;
    });
    for (const prerequisite of choices) yield { step, prerequisite };
  }
}

export function available(
  needs: readonly (readonly number[])[],
  done: (index: number) => boolean,
  scenario: FlatScenario,
): number[] {
  const ready = needs.flatMap((parents, index) =>
    !done(index) && parents.every((parent) => done(parent)) ? [index] : [],
  );
  if (ready.length) return ready;
  const waiting = scenario.steps.filter((_, index) => !done(index));
  throw new DslScenarioError(
    scenario.name,
    undefined,
    `lanes wait for each other: ${waiting.map((step) => JSON.stringify(step.label)).join(", ")}`,
    waiting[0]?.span,
    { code: "lane-deadlock" },
  );
}
