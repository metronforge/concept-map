import type { RunEvent } from "../../../schema/playwright-run.js";
import type { Segment } from "./segments.js";

/** One action, or a named group of actions, as the arrow shows it. */
export interface Unit {
  text: string;
  /** The actions of a group. */
  actions: string[];
  first: RunEvent;
}

interface Group {
  key: string;
  title: string;
}

function groupsOf(event: RunEvent, explicit: Map<RunEvent, string>): Group[] {
  const title = explicit.get(event);
  const step = event.steps[0];
  return [
    ...(title === undefined ? [] : [{ key: "rule:" + title, title }]),
    ...(event.hook ? [{ key: "hook", title: "before the test" }] : []),
    ...(step === undefined
      ? []
      : [{ key: `step:${event.group}:${step}`, title: step }]),
  ];
}

/** A group names an arrow only if all its actions are on this arrow. */
export function unitReader(
  segments: readonly Segment[],
  explicit: Map<RunEvent, string>,
  text: (event: RunEvent) => string,
) {
  const places = new Map<string, Set<Segment>>();
  const sizes = new Map<string, number>();
  for (const segment of segments)
    for (const event of segment.actions)
      for (const { key } of groupsOf(event, explicit)) {
        places.set(key, (places.get(key) ?? new Set()).add(segment));
        sizes.set(key, (sizes.get(key) ?? 0) + 1);
      }
  const groupOf = (event: RunEvent) =>
    groupsOf(event, explicit).find(
      ({ key }) =>
        places.get(key)!.size === 1 && (key !== "hook" || sizes.get(key)! > 1),
    );
  return (segment: Segment): Unit[] => {
    const units: (Unit & { key?: string })[] = [];
    for (const event of segment.actions) {
      const group = groupOf(event);
      const own = text(event);
      const last = units.at(-1);
      if (last && group && last.key === group.key) {
        if (last.actions.at(-1) !== own) last.actions.push(own);
      } else if (group)
        units.push({
          key: group.key,
          text: group.title,
          actions: [own],
          first: event,
        });
      else if (last?.text !== own || last.key)
        units.push({ text: own, actions: [], first: event });
    }
    return units;
  };
}
