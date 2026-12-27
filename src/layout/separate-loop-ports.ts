import { arrowheadSize } from "../schema/arrowhead.js";
import { compactLoops, interference, routeBounds } from "./loop-geometry.js";
import type {
  LabelSize,
  LayoutBox,
  LayoutGraph,
  LayoutResult,
  LayoutRoute,
} from "./types.js";

type Axis = 0 | 1;

interface Loop {
  id: string;
  route: LayoutRoute;
  across: Axis;
  depth: number;
  node: string;
  label: LabelSize | undefined;
}

function repeatedPorts(graph: LayoutGraph, result: LayoutResult) {
  const groups = new Map<string, Loop[]>();
  for (const { id, from, to, label } of graph.edges) {
    if (from !== to) continue;
    const route = result.edges[id];
    if (route.points.length !== 4) continue;
    const [start, bend, corner, end] = route.points;
    const across = start[0] === bend[0] ? 0 : 1;
    const outward = across === 0 ? 1 : 0;
    const delta = bend[outward] - start[outward];
    if (
      !delta ||
      start[across] !== bend[across] ||
      end[across] !== corner[across] ||
      start[outward] !== end[outward] ||
      bend[outward] !== corner[outward]
    )
      continue;
    const key = JSON.stringify([from, start, end, Math.sign(delta)]);
    const group = groups.get(key) ?? [];
    group.push({
      id,
      route,
      across,
      depth: Math.abs(delta),
      node: from,
      label,
    });
    groups.set(key, group);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}

/** Give nested engine loops distinct contacts on the same side. */
export function separateLoopPorts(
  graph: LayoutGraph,
  result: LayoutResult,
  fixed: ReadonlySet<string>,
): LayoutResult {
  const groups = repeatedPorts(graph, result);
  if (!groups.length) return result;
  const edges = { ...result.edges };
  for (const loops of groups) {
    loops.sort((a, b) => a.depth - b.depth);
    spaceGroup(graph, result.nodes, edges, loops, fixed);
  }
  return { ...result, edges };
}

function spaceGroup(
  graph: LayoutGraph,
  nodes: LayoutResult["nodes"],
  edges: LayoutResult["edges"],
  loops: Loop[],
  fixed: ReadonlySet<string>,
) {
  const box = nodes[loops[0].node];
  while (loops.length > 1 && availablePitch(loops, box) < arrowheadSize) {
    if (!moveToFreeSide(graph, nodes, edges, loops, fixed, box)) break;
  }
  const pitch = Math.min(arrowheadSize, availablePitch(loops, box));
  const room = spaceAtCorners(loops[0], box);
  const inset =
    loops.length < 2 ? 0 : Math.max(0, pitch * (loops.length - 1) - room);
  loops.forEach(({ id, route, across }, i) => {
    const direction = Math.sign(
      route.points[3][across] - route.points[0][across],
    );
    const offset = (pitch * i - inset) * direction;
    const points = route.points.map((point, j) => {
      const next: typeof point = [...point];
      next[across] += j < 2 ? -offset : offset;
      return next;
    });
    edges[id] = { ...route, points };
  });
}

function availablePitch(loops: Loop[], box: LayoutBox) {
  if (loops.length === 1) return arrowheadSize;
  const loop = loops[0];
  const span = Math.abs(
    loop.route.points[3][loop.across] - loop.route.points[0][loop.across],
  );
  // Narrow the inner loop only as needed, leaving its outgoing line clear of the head.
  const inset = Math.max(0, span - arrowheadSize) / 2;
  return Math.max(0, spaceAtCorners(loop, box) + inset) / (loops.length - 1);
}

function spaceAtCorners({ route, across }: Loop, box: LayoutBox) {
  const ports = [route.points[0][across], route.points[3][across]];
  const roomBefore = Math.min(...ports) - box[across];
  const roomAfter = box[across] + box[across + 2] - Math.max(...ports);
  const room = Math.min(roomBefore, roomAfter);
  // On a very short side, share the remaining space between the heads and corners.
  return room - Math.min(arrowheadSize / 2, room / 2);
}

function moveToFreeSide(
  graph: LayoutGraph,
  nodes: LayoutResult["nodes"],
  edges: LayoutResult["edges"],
  loops: Loop[],
  fixed: ReadonlySet<string>,
  box: LayoutBox,
) {
  const neighbors = Object.entries(nodes)
    .filter(([id]) => id !== loops[0].node)
    .map(([, b]) => b);
  for (let i = loops.length - 1; i >= 0; i--) {
    const loop = loops[i];
    if (fixed.has(loop.id)) continue;
    const obstacles = neighbors.concat(
      graph.edges
        .filter(({ id }) => id !== loop.id)
        .map(({ id, label }) => routeBounds(edges[id], label)),
    );
    const spare = freeSide(box, loop, obstacles);
    if (!spare) continue;
    edges[loop.id] = spare;
    loops.splice(i, 1);
    return true;
  }
  return false;
}

function freeSide(box: LayoutBox, loop: Loop, obstacles: LayoutBox[]) {
  const outward = loop.across === 0 ? 1 : 0;
  const current = loop.route.points[0][outward];
  return compactLoops(box, loop.label).find((route) => {
    const [start, bend] = route.points;
    const sameSide =
      start[outward] !== bend[outward] && start[outward] === current;
    return !sameSide && interference(route, loop.label, obstacles) === 0;
  });
}
