import type { LayoutBox, LayoutPoint, LayoutResult } from "../types.js";
import { channelInput } from "./channel-input.js";
import {
  routeChannelLayout,
  routeLayout,
  type ChannelProblem,
} from "./channel-layout.js";

type Graph = Parameters<typeof routeLayout>[0];
type Terminal = ChannelProblem["edges"][number]["from"];

/** Frames supply terminal geometry without blocking travel through a background. */
export function routeWithFramePorts(
  graph: Graph,
  original: LayoutResult,
  viewBox: LayoutPoint,
  frames: Record<string, LayoutBox>,
) {
  const ordinary = graph.edges.filter(
    ({ from, to }) =>
      !Object.hasOwn(frames, from) && !Object.hasOwn(frames, to),
  );
  if (ordinary.length === graph.edges.length)
    return routeLayout(graph, original, original.nodes, viewBox);
  const input = channelInput({ edges: ordinary }, original, original.nodes);
  if (!input) return null;
  const edges: ChannelProblem["edges"] = [...input.edges];
  for (const { id, from, to } of graph.edges) {
    if (!Object.hasOwn(frames, from) && !Object.hasOwn(frames, to)) continue;
    const points = original.edges[id].points;
    const start = terminal(from, points[0], original.nodes, frames);
    const end = terminal(to, points.at(-1)!, original.nodes, frames);
    if (!start || !end) return null;
    edges.push({ id, from: start, to: end });
  }
  return routeChannelLayout(graph, original, original.nodes, viewBox, {
    ...input,
    edges,
  });
}

function terminal(
  id: string,
  [x, y]: LayoutPoint,
  nodes: Record<string, LayoutBox>,
  frames: Record<string, LayoutBox>,
): Terminal | undefined {
  const kind = Object.hasOwn(frames, id) ? "frame" : "node";
  const box = kind === "frame" ? frames[id] : nodes[id];
  if (!box) return;
  const [left, top, width, height] = box;
  const right = left + width,
    bottom = top + height;
  const ports = [
    { side: "left", point: [left, Math.max(top, Math.min(bottom, y))] },
    { side: "right", point: [right, Math.max(top, Math.min(bottom, y))] },
    { side: "top", point: [Math.max(left, Math.min(right, x)), top] },
    { side: "bottom", point: [Math.max(left, Math.min(right, x)), bottom] },
  ] as const;
  const gap = ({ point: [a, b] }: (typeof ports)[number]) =>
    Math.hypot(a - x, b - y);
  const best = ports.reduce((a, b) => (gap(a) <= gap(b) ? a : b));
  return { id, kind, point: [...best.point], sides: [best.side] };
}
