import type { ResolvedMap } from "../schema.js";
import type { LogLine } from "./frame.js";
import type { Point } from "./path.js";
import { flowPoints } from "./flow-points.js";
export type Segment =
  | { type: "pause"; duration: number; at: Point }
  | { type: "jump"; duration: number; from: Point; to: Point }
  | {
      type: "travel";
      duration: number;
      edge: string;
      reverse: boolean;
      from: Point;
      to: Point;
    };
export interface FlowPlan {
  segments: Segment[];
  hops: {
    startSegment: number;
    segment: number;
    step: number;
    node: string;
    log: string[];
    fail: boolean;
  }[];
}
export function planFlow(
  map: ResolvedMap,
  scenario: number,
  geo: { length(edge: string): number },
): FlowPlan {
  const s = map.scenarios[scenario],
    flow = s.flow ?? [];
  const plan: FlowPlan = { segments: [], hops: [] };
  let pos: Point | undefined;
  for (const [i, h] of flow.entries()) {
    const { from, to, jump } = flowPoints(map, flow, i, pos);
    if (!pos) plan.segments.push({ type: "pause", duration: 400, at: from });
    const startSegment = plan.segments.length;
    if (jump) plan.segments.push(jump);
    if (h.edge) {
      plan.segments.push({
        type: "travel",
        duration: Math.max(220, geo.length(h.edge) / 0.28),
        edge: h.edge,
        reverse: !!h.reverse,
        from,
        to,
      });
    }
    pos = to;
    plan.hops.push({
      startSegment,
      segment: plan.segments.length,
      step: s.steps.findIndex((t) => t.id === h.step),
      node: h.node,
      log: h.log,
      fail: !!h.fail,
    });
    plan.segments.push({
      type: "pause",
      duration: h.fail ? 750 : 280,
      at: pos,
    });
  }
  return plan;
}
export function appendLog(previous: LogLine[], lines: string[]): LogLine[] {
  return [
    ...previous.map((l) => ({ text: l.text, kind: "old" as const })),
    ...lines.map((text) => ({
      text,
      kind: text.startsWith("Error") ? ("err" as const) : ("new" as const),
    })),
  ];
}
export function reducedFlow(
  map: ResolvedMap,
  scenario: number,
): {
  trail: string[];
  visited: string[];
  failed: string[];
  log: LogLine[];
  lastStep: number;
} {
  const s = map.scenarios[scenario];
  const trail = new Set<string>(),
    visited = new Set<string>(),
    failed = new Set<string>();
  let log: LogLine[] = [],
    lastStep = -1;
  for (const h of s.flow ?? []) {
    if (h.edge) trail.add(h.edge);
    (h.fail ? failed : visited).add(h.node);
    log = appendLog(log, h.log);
    lastStep = s.steps.findIndex((t) => t.id === h.step);
  }
  return {
    trail: [...trail],
    visited: [...visited],
    failed: [...failed],
    log,
    lastStep,
  };
}
