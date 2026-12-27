import type { FlowPlan } from "../model/flow.js";
import type { Timeline } from "../model/moment.js";
import { finite, readStarts, type TimelineOptions } from "./options.js";

type Span = { start: number; end: number };
export interface Schedule {
  steps: Timeline["steps"];
  spans: Span[];
  duration: number;
  playback: boolean;
}

function ownership(plan: FlowPlan, ids: string[], ordered: boolean) {
  const owners: number[] = [];
  for (const [i, hop] of plan.hops.entries()) {
    const previous = plan.hops[i - 1];
    if (ordered && previous && previous.step > hop.step)
      throw new Error(
        `Hop ${i + 1} goes from step "${ids[previous.step]}" back to step "${ids[hop.step]}"`,
      );
    for (let j = i ? hop.startSegment : 0; j <= hop.segment; j++)
      owners[j] = hop.step;
  }
  return owners;
}

function afterLastStart(value: number, last: { id: string; start: number }) {
  if (finite(`End for step "${last.id}"`, value) < last.start)
    throw new RangeError(
      `End ${value} ms is before start of step "${last.id}" at ${last.start} ms`,
    );
  return value;
}

function extendEnd(value: number, natural: number) {
  if (finite("End", value) < natural)
    throw new RangeError(
      `End ${value} ms is before the natural end ${natural} ms`,
    );
  return value;
}

export function schedule(
  plan: FlowPlan,
  ids: string[],
  options: TimelineOptions,
): Schedule {
  const starts = readStarts(ids, options.starts);
  const playback = options.view === "all" && !starts;
  const owners = ownership(plan, ids, !playback);
  if (playback) return playbackSchedule(plan, ids, owners, options.end);
  const lengths = ids.map(() => 0);
  plan.segments.forEach((segment, i) => {
    lengths[owners[i]] += segment.duration;
  });
  let next = 0;
  const steps = ids.map((id, i) => {
    const start = starts?.[i] ?? next;
    const natural =
      !starts && options.view !== "all"
        ? Math.max(2000, lengths[i])
        : lengths[i];
    next = starts?.[i + 1] ?? start + natural;
    if (i === ids.length - 1 && options.end !== undefined) {
      next = starts
        ? afterLastStart(options.end, { id, start })
        : extendEnd(options.end, next);
    }
    return { id, start, end: next };
  });
  const spans = fitSegments(plan, owners, lengths, steps);
  return { steps, spans, duration: next, playback };
}

function fitSegments(
  plan: FlowPlan,
  owners: number[],
  lengths: number[],
  steps: Timeline["steps"],
) {
  let elapsed = 0;
  return plan.segments.map((segment, i) => {
    const owner = owners[i];
    const { start, end } = steps[owner];
    if (owners[i - 1] !== owner) elapsed = 0;
    const scale = Math.min(1, (end - start) / lengths[owner]);
    const from = start + elapsed * scale;
    elapsed += segment.duration;
    return { start: from, end: Math.min(end, start + elapsed * scale) };
  });
}

function playbackSchedule(
  plan: FlowPlan,
  ids: string[],
  owners: number[],
  end?: number,
): Schedule {
  let duration = 0;
  const spans = plan.segments.map(({ duration: length }) => {
    const start = duration;
    duration += length;
    return { start, end: duration };
  });
  const windows = new Map<number, Span>();
  for (const [i, owner] of owners.entries()) {
    const span = spans[i];
    const window = windows.get(owner);
    if (window) window.end = span.end;
    else windows.set(owner, { ...span });
  }
  let cursor = 0;
  const steps = ids.map((id, i) => {
    const { start, end } = windows.get(i) ?? { start: cursor, end: cursor };
    cursor = end;
    return { id, start, end };
  });
  if (end !== undefined) {
    const last = steps[owners.at(-1) ?? 0];
    duration = extendEnd(end, duration);
    last.end = duration;
  }
  return { steps, spans, duration, playback: true };
}
