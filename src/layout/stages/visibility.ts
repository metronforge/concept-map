/**
 * Which step numbers a reader can see at the same time. Boxes, arrows,
 * labels, lanes and frames are always painted (unrevealed ones as ghosts),
 * but a step number is painted only in the presentation states that show it:
 * one scenario, in step mode at one step or in whole-map mode. Two numbers
 * that never share a state cannot cover each other.
 *
 * This restates the playback contract on its own, so the checker does not
 * depend on the player; a test compares the two on every state.
 */
import type { ResolvedMap } from "../../schema.js";

/** A presentation state: a scenario and a step, or the whole map. */
export interface When {
  scenario: string;
  /** Step id in step mode; absent in whole-map mode. */
  step?: string;
}

/** Step-number id → the states that paint it, as `scenario index:step`. */
export type Visibility = ReadonlyMap<string, ReadonlySet<string>>;

type Scenario = ResolvedMap["scenarios"][number];

/** The numbers one state paints, with the ids the checker uses. */
export function painted(
  map: ResolvedMap,
  s: Scenario,
  i: number,
  k: number | "all",
) {
  const all = k === "all";
  const steps = s.steps;
  const upto = all ? steps.length - 1 : k;
  const first = new Set(steps.slice(0, upto + 1).flatMap((t) => t.edges));
  const repeat = s.repeatBadges ?? [];
  const ids: string[] = [];
  for (const [id, edge] of Object.entries(map.edges))
    if (
      edge.badge &&
      first.has(id) &&
      (all || s.display.edgeBadges) &&
      !repeat.some(
        (b) =>
          b.edge === id &&
          (all
            ? b.step === steps.find((t) => t.edges.includes(id))?.id
            : b.step === steps[k].id),
      )
    )
      ids.push(`step:${id}`);
  // Reports name a repeated number by its step; route comparison names each
  // one by its position in the list as well.
  repeat.forEach((b, j) => {
    const index = steps.findIndex((t) => t.id === b.step);
    if ((all || index === k) && steps[index]?.edges.includes(b.edge))
      ids.push(`repeat:${i}:${b.step}`, `repeat:${i}:${j}:${b.step}`);
  });
  if (s.display.nodeBadges)
    steps.forEach((step, j) => {
      if (j <= upto && !step.edges.length && step.current.length)
        ids.push(`node-step:${i}:${step.id}`);
    });
  return ids;
}

/** Every reachable state of every scenario, and the numbers it paints. */
export function visibility(map: ResolvedMap): Visibility {
  const result = new Map<string, Set<string>>();
  // Every number the map defines is known, even one no state paints.
  for (const [id, edge] of Object.entries(map.edges))
    if (edge.badge) result.set(`step:${id}`, new Set());
  map.scenarios.forEach((s, i) => {
    (s.repeatBadges ?? []).forEach((b, j) => {
      result.set(`repeat:${i}:${b.step}`, new Set());
      result.set(`repeat:${i}:${j}:${b.step}`, new Set());
    });
    s.steps.forEach((step) =>
      result.set(`node-step:${i}:${step.id}`, new Set()),
    );
  });
  map.scenarios.forEach((s, i) => {
    const states: (number | "all")[] = [...s.steps.keys(), "all"];
    for (const k of states)
      for (const id of painted(map, s, i, k)) {
        if (!result.has(id)) result.set(id, new Set());
        result.get(id)!.add(`${i}:${k === "all" ? "all" : s.steps[k]!.id}`);
      }
  });
  return result;
}

/** A state that paints both numbers, or undefined when none does. An id the
 * model does not know is treated as always painted. */
export function together(
  map: ResolvedMap,
  states: Visibility,
  a: string,
  b: string,
): When | undefined {
  const left = states.get(a);
  const right = states.get(b);
  const shared = !left
    ? right
      ? [...right]
      : ["*"]
    : [...left].filter((key) => !right || right.has(key));
  const key = shared[0];
  if (key === undefined) return undefined;
  if (key === "*") return { scenario: map.scenarios[0]?.id ?? "" };
  const [index, step] = key.split(":") as [string, string];
  const scenario = map.scenarios[Number(index)]!;
  return step === "all"
    ? { scenario: scenario.id }
    : { scenario: scenario.id, step };
}
