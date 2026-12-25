import {
  shape,
  outline,
  distance as gapToShape,
  type Outline,
} from "../../schema/outline.js";
import type { Rect, Vec } from "./plane.js";
import { reportDistance } from "./report-distance.js";

/**
 * How far a route end may stop short of its box, in em of arrow-label text:
 * about half the arrow marker, which is drawn beyond the path end.
 */
export const ATTACH_TOLERANCE = 0.4;

/**
 * A graph edge whose drawn route is not a continuous line between the
 * boundaries of its two boxes. Each defect is one hard defect.
 * `empty`: no segment of positive length. `disconnected`: a subpath starts
 * away from where the previous one ended. `detached`: an end lies `gap` em
 * outside its box. `penetrates`: the route runs `depth` em inside its own
 * endpoint box. Distances are in em of arrow-label text, like contacts.
 */
export type RouteDefect =
  | { edge: string; kind: "empty" | "disconnected" }
  | { edge: string; kind: "detached"; end: "from" | "to"; gap: number }
  | { edge: string; kind: "penetrates"; node: string; depth: number };

type Nodes = Readonly<Record<string, { box: Rect; kind?: string }>>;
type Kinds = Parameters<typeof shape>[0]["kinds"];
// Signed distance is convex on a segment. Minimise it on the closed interval.
function depthOnShape(a: Vec, b: Vec, o: Outline) {
  const gap = (t: number) =>
    gapToShape(o, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 60; i++) {
    const t = (hi - lo) / 3;
    if (gap(lo + t) < gap(hi - t)) hi -= t;
    else lo += t;
  }
  return -Math.min(gap(0), gap(1), gap((lo + hi) / 2));
}

interface Route {
  id: string;
  from: string;
  to: string;
  lines: Vec[][];
}

const insets = ([x, y]: Vec, [bx, by, w, h]: Rect) => [
  x - bx,
  bx + w - x,
  y - by,
  by + h - y,
];
const inset = (p: Vec, box: Rect) => Math.min(...insets(p, box));
const pointGap = ([x, y]: Vec, [bx, by, w, h]: Rect) =>
  Math.hypot(Math.max(bx - x, 0, x - bx - w), Math.max(by - y, 0, y - by - h));

/** Deepest point of a segment inside a box: the inset is concave along the
 * segment, so its maximum lies at an end or where two sides are equidistant. */
function segmentDepth(a: Vec, b: Vec, box: Rect): number {
  const at = (t: number): Vec => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
  ];
  const sides = [0, 1, 2, 3].map((k) => {
    const f0 = insets(a, box)[k];
    return [f0, insets(b, box)[k] - f0];
  });
  const ts = [0, 1];
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const slope = sides[i][1] - sides[j][1];
      if (slope) ts.push((sides[j][0] - sides[i][0]) / slope);
    }
  return Math.max(
    ...ts.filter((t) => t >= 0 && t <= 1).map((t) => inset(at(t), box)),
  );
}

function routeDepth(lines: Vec[][], box: Rect, o?: Outline): number {
  let depth = -Infinity;
  for (const line of lines)
    for (let k = 1; k < line.length; k++)
      depth = Math.max(
        depth,
        o
          ? depthOnShape(line[k - 1], line[k], o)
          : segmentDepth(line[k - 1], line[k], box),
      );
  return depth;
}

/** Route verdicts for every graph edge, from the drawn shapes alone. Ends at
 * nodes without a box (hand drawings may omit one) are not judged. */
export function routeDefects(
  routes: readonly Route[],
  nodes: Nodes,
  size: number,
  tolerance: number,
  distance = reportDistance,
  kinds?: Kinds,
): RouteDefect[] {
  return routes.flatMap((route) =>
    judgeRoute(route, nodes, size, tolerance, distance, kinds),
  );
}

function judgeRoute(
  { id, from, to, lines }: Route,
  nodes: Nodes,
  size: number,
  tolerance: number,
  distance: (em: number) => number,
  kinds?: Kinds,
): RouteDefect[] {
  if (!lines.length) return [{ edge: id, kind: "empty" }];
  const out: RouteDefect[] = [];
  const breaks = lines.some(
    (line, k) =>
      k && pointGap(line[0], [...lines[k - 1].at(-1)!, 0, 0]) > tolerance,
  );
  if (breaks) out.push({ edge: id, kind: "disconnected" });
  checkEnds({ id, from, to, lines }, nodes, kinds, size, distance, out);
  for (const node of new Set([from, to])) {
    const box = nodes[node]?.box;
    const s = shape({ kinds }, nodes[node]);
    const depth = box
      ? routeDepth(lines, box, s ? outline(s, box) : undefined)
      : -Infinity;
    if (depth > (s ? Math.min(0.5, tolerance) : tolerance))
      out.push({
        edge: id,
        kind: "penetrates",
        node,
        depth: distance(depth / size),
      });
  }
  return out;
}

function checkEnds(
  { id, from, to, lines }: Route,
  nodes: Nodes,
  kinds: Kinds,
  size: number,
  distance: (n: number) => number,
  out: RouteDefect[],
) {
  const ends = [
    ["from", lines[0][0], from],
    ["to", lines.at(-1)!.at(-1)!, to],
  ] as const;
  for (const [end, point, node] of ends) {
    const box = nodes[node]?.box;
    const s = shape({ kinds }, nodes[node]);
    const gap = s
      ? gapToShape(outline(s, box), point)
      : box
        ? pointGap(point, box)
        : 0;
    if (gap > (s ? 0.5 : ATTACH_TOLERANCE * size))
      out.push({ edge: id, kind: "detached", end, gap: distance(gap / size) });
  }
}
