import type { FlatScenario, Order } from "../lanes.js";

interface Graph {
  needs: number[][];
  peers(index: number): readonly number[];
}

function laneWaits(
  scenario: FlatScenario,
  lanes: readonly Order[],
  needs: number[][],
  peerGroups: Map<number, () => number[]>,
): void {
  const indices = lanes.flatMap((lane) =>
    lane.filter((item) => typeof item === "number"),
  );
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
  function sequence(order: Order, before: number[]): number[] {
    for (const item of order) {
      if (typeof item === "number") {
        needs[item]!.push(...before);
        before = [item];
      } else {
        laneWaits(scenario, item.lanes, needs, peerGroups);
        before = item.lanes.flatMap((lane) => sequence(lane, before));
      }
    }
    return before;
  }

  sequence(scenario.order ?? scenario.steps.map((_, index) => index), []);
  return { needs, peers: (index) => peerGroups.get(index)?.() ?? [] };
}
