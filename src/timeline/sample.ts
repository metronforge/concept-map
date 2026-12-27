import type { ResolvedMap } from "../schema.js";
import type { Moment, Timeline } from "../model/moment.js";
import type { Segment } from "../model/flow.js";
import { firstIndex, interpolate } from "./measure.js";
import type { drawings } from "./drawing.js";
import type { Schedule } from "./schedule.js";
import { finite } from "./options.js";

type Drawing = ReturnType<ReturnType<typeof drawings>>;
type Hop = Drawing["plan"]["hops"][number];

export function sample(
  map: ResolvedMap,
  drawing: Drawing,
  schedule: Schedule,
  scenario: number,
  view: Timeline["view"],
  requested: number,
): Moment {
  const { plan } = drawing;
  const { spans, duration } = schedule;
  const time = Math.min(duration, Math.max(0, finite("Time", requested)));
  const done = time >= duration;
  const started = !!spans.length && time >= spans[0].start;
  const reached = started
    ? firstIndex(
        plan.hops.length,
        (i) => spans[plan.hops[i].segment].start > time,
      )
    : 0;
  const step = stepAt(plan.hops, schedule, time);
  const last = plan.hops[reached - 1];
  const pulsing =
    !done && last && time < spans[last.segment].end ? last : undefined;
  const moment: Moment = {
    time,
    state: { scenario, step, mode: view },
    hops: reached,
    ...marks(
      map.scenarios[scenario].flow ?? [],
      reached,
      view,
      plan.hops,
      step,
    ),
  };
  if (pulsing && (view === "all" || pulsing.fail)) moment.now = pulsing.node;
  if (!done && started)
    addDot(moment, drawing, schedule, pulsing?.fail ?? false);
  return moment;
}

function addDot(
  moment: Moment,
  { plan, path }: Drawing,
  { spans }: Schedule,
  fail: boolean,
) {
  const time = moment.time;
  const next = firstIndex(spans.length, (i) => spans[i].end > time);
  const flowing = spans[next]?.start <= time;
  const i = flowing ? next : next - 1;
  const span = spans[i];
  const segment = plan.segments[i];
  const fraction = flowing ? (time - span.start) / (span.end - span.start) : 1;
  const [x, y] = position(segment, path, fraction);
  moment.dot = { x, y, fail };
  if (
    moment.state.mode === "all" &&
    segment.type === "travel" &&
    !moment.trail.includes(segment.edge)
  )
    moment.trail.push(segment.edge);
}

function stepAt(
  hops: Hop[],
  { playback, spans, steps }: Schedule,
  time: number,
) {
  if (playback) {
    const next = firstIndex(
      hops.length,
      (i) => spans[hops[i].startSegment].start > time,
    );
    return hops[next - 1]?.step ?? 0;
  }
  return Math.max(
    0,
    firstIndex(steps.length, (i) => steps[i].start > time) - 1,
  );
}

function position(segment: Segment, path: Drawing["path"], t: number) {
  if (segment.type === "pause") return segment.at;
  if (segment.type === "travel")
    return path(segment.edge).at(segment.reverse ? 1 - t : t);
  return interpolate(segment.from, segment.to, t);
}

function marks(
  flow: NonNullable<ResolvedMap["scenarios"][number]["flow"]>,
  reached: number,
  view: Timeline["view"],
  hops: Hop[],
  step: number,
) {
  const trail = new Set<string>(),
    visited = new Set<string>(),
    failed = new Set<string>();
  for (let i = 0; i < reached; i++) {
    const { edge, node, fail } = flow[i];
    if (view === "all") {
      if (edge) trail.add(edge);
      (fail ? failed : visited).add(node);
    } else if (fail && hops[i].step === step) failed.add(node);
  }
  return { trail: [...trail], visited: [...visited], failed: [...failed] };
}
