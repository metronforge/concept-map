import type { ResolvedMap } from "../../schema.js";
import { distance, outline, rim, shape } from "../../schema/outline.js";
import { viewport } from "../../schema/viewport.js";
import { segmentRectGap, type Rect, type Vec } from "../stages/plane.js";
import { polylines } from "../stages/paths.js";
import { lineEpsilon } from "../stages/orthogonal.js";

export type Segment = readonly [Vec, Vec];
type Node = { box: Rect; kind?: string };
const clamp = (n: number, a: number, b: number) =>
  Math.max(Math.min(a, b), Math.min(Math.max(a, b), n));

function shapeGap(map: ResolvedMap, node: Node, [a, b]: Segment): number {
  const kind = shape(map, node);
  if (!kind) return Math.max(0, segmentRectGap(a, b, node.box));
  const o = outline(kind, node.box);
  const gap = (p: Vec) => {
    const signed = distance(o, p);
    if (!o.diamond) return Math.max(0, signed);
    if (signed <= 0) return 0;
    const q = rim(kind, [...node.box], [...p]);
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  };
  if (Math.abs(a[0] - b[0]) <= lineEpsilon)
    return gap([a[0], clamp(o.cy, a[1], b[1])]);
  if (Math.abs(a[1] - b[1]) <= lineEpsilon)
    return gap([clamp(o.cx, a[0], b[0]), a[1]]);
  const at = (t: number) =>
    gap([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  let lo = 0,
    hi = 1;
  for (let pass = 0; pass < 32; pass++) {
    const third = (hi - lo) / 3;
    if (at(lo + third) < at(hi - third)) hi -= third;
    else lo += third;
  }
  return Math.min(at(0), at(1), at((lo + hi) / 2));
}

function runDirection(a: Vec, b: Vec): Vec {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  return [dx / length, dy / length];
}

export function routeSegments(path: string): Segment[] {
  return polylines(path, true).flatMap((line) => {
    const runs: Segment[] = [];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= lineEpsilon) continue;
      const last = runs.at(-1);
      const [dx, dy] = runDirection(a, b);
      const [u, v] = last ? runDirection(...last) : [0, 0];
      if (last && Math.hypot(dx - u, dy - v) <= lineEpsilon)
        runs[runs.length - 1] = [last[0], b];
      else runs.push([a, b]);
    }
    return runs;
  });
}

function cornerDistance(box: Rect, point: Vec, along: Vec): [number, number] {
  const tangent = Math.abs(along[0]) > Math.abs(along[1]) ? 1 : 0;
  const start = box[tangent],
    span = box[tangent + 2];
  const middle = Math.abs(point[tangent] - start - span / 2);
  return [span / 2 - middle, middle];
}

function endDistances(
  ends: readonly [string, string],
  boxes: Record<string, Node>,
  runs: Segment[],
) {
  const first = runs[0],
    last = runs.at(-1);
  const a = boxes[ends[0]],
    b = boxes[ends[1]];
  const candidates: [number, number][] = [];
  if (first && a)
    candidates.push(cornerDistance(a.box, first[0], runDirection(...first)));
  if (last && b)
    candidates.push(cornerDistance(b.box, last[1], runDirection(...last)));
  return candidates;
}

function edgeClearances(
  map: ResolvedMap,
  boxes: Record<string, Node>,
  ends: readonly [string, string],
  runs: Segment[],
) {
  let clearance = Infinity,
    own = Infinity;
  for (const [id, node] of Object.entries(boxes)) {
    const terminal = ends.includes(id);
    for (const [index, run] of runs.entries()) {
      if (terminal && (index === 0 || index === runs.length - 1)) continue;
      const gap = shapeGap(map, node, run);
      if (terminal) own = Math.min(own, gap);
      else clearance = Math.min(clearance, gap);
    }
  }
  return { clearance, own };
}

function detour(runs: Segment[]) {
  const first = runs[0]?.[0],
    last = runs.at(-1)?.[1];
  if (!first || !last) return 0;
  const direct = Math.abs(first[0] - last[0]) + Math.abs(first[1] - last[1]);
  const length = runs.reduce(
    (sum, [a, b]) => sum + Math.hypot(a[0] - b[0], a[1] - b[1]),
    0,
  );
  return length / direct;
}

export function arrowRoom(map: ResolvedMap, scale: number) {
  const boxes = { ...map.frames, ...map.nodes };
  const [x, y, w, h] = viewport(map.viewBox);
  const reading = map.direction === "right" ? 0 : 1;
  return Object.entries(map.edges).map(([id, { from, to, path }]) => {
    const runs = routeSegments(path);
    const ends = [from, to] as const;
    const a = boxes[from]?.box,
      b = boxes[to]?.box;
    const forward =
      from !== to &&
      a &&
      b &&
      b[reading] + b[reading + 2] / 2 >= a[reading] + a[reading + 2] / 2;
    const { clearance, own } = edgeClearances(map, map.nodes, ends, runs);
    const corners = endDistances(ends, boxes, runs);
    const border = Math.min(
      ...runs.flatMap((run) =>
        run.map(([u, v]) => Math.min(u - x, v - y, x + w - u, y + h - v)),
      ),
    );
    const ratio = detour(runs);
    return {
      id,
      ends,
      runs,
      clearance,
      own,
      corners,
      border,
      detour: ratio,
      detourBad: !!forward && ratio > 3 + lineEpsilon,
      cornerBad: corners.some(
        ([gap, middle]) =>
          gap + lineEpsilon < 6 * scale && middle > lineEpsilon,
      ),
    };
  });
}
