import type { RunEvent } from "../../../schema/playwright-run.js";
import { shorten } from "./phrases.js";
import type { Segment } from "./segments.js";
import type { Unit } from "./units.js";

/** A stretch of a segment. Only the last one ends with the checks. */
export interface Part {
  units: Unit[];
  /** All the work, also when it was repeated. */
  done: Unit[];
  events: RunEvent[];
  /** The test did the same several times in a row. */
  times: number;
  /** Where an unchecked stretch leaves the page. */
  reached?: string;
}

export const ready = "Ready for the test";
export const after = (unit: Unit) => `After: ${shorten(unit.text)}`;

const tooMany = 6;
const smallest = 3;
const enters = new Set(["fill", "type", "select", "attach", "check", "clear"]);
const sends = new Set(["click", "press", "tap", "doubleClick"]);

/** A long way without checks breaks where a form is sent or a page opens. */
function breaks(units: Unit[]) {
  const cuts: number[] = [];
  if (units.length <= tooMany) return cuts;
  let start = 0;
  let entered = false;
  units.forEach(({ first: { action } }, i) => {
    if (i - start >= smallest && action === "open") cut(i);
    entered ||= enters.has(action);
    if (entered && sends.has(action) && i + 1 - start >= smallest) cut(i + 1);
  });
  function cut(at: number) {
    if (at === start || units.length - at < 2) return;
    cuts.push(at);
    start = at;
    entered = false;
  }
  return cuts;
}

export function partsOf(segment: Segment, units: Unit[]): Part[] {
  const body = units.findIndex(({ first }) => !first.hook);
  const prepared = body === 1 && units[0]!.actions.length > 1 ? 1 : 0;
  const cuts = [
    ...(prepared ? [prepared] : []),
    ...breaks(units.slice(prepared)).map((at) => at + prepared),
  ];
  const starts = [0, ...cuts];
  const place = (at: number) => segment.events.indexOf(units[at]!.first);
  const parts = starts.map((start, i): Part => {
    const end = starts[i + 1];
    const inside = units.slice(start, end);
    return {
      units: inside,
      done: [...inside],
      times: 1,
      events: segment.events.slice(
        i ? place(start) : 0,
        end === undefined ? undefined : place(end),
      ),
      ...(end !== undefined && {
        reached: end === prepared ? ready : after(inside.at(-1)!),
      }),
    };
  });
  return repeated(parts);
}

/** Such as filling and sending the same form for different things. */
const alike = (a: Part, b: Part) =>
  a.reached !== undefined &&
  a.reached === b.reached &&
  a.units.length === b.units.length;

/** Shows work repeated several times in a row as one arrow. */
function repeated(parts: Part[]) {
  const output: Part[] = [];
  for (const part of parts) {
    const last = output.at(-1);
    if (last && alike(last, part)) {
      last.done.push(...part.done);
      last.events.push(...part.events);
      last.times++;
    } else output.push(part);
  }
  return output;
}
