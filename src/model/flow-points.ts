import type { ResolvedMap } from "../schema.js";
import { outline, shape } from "../schema/outline.js";
import { pathEnds, type Point } from "./path.js";

type Flow = NonNullable<ResolvedMap["scenarios"][number]["flow"]>;

/** A hop follows an arrow or waits at a single point. The first hop's
 * departure also gives the position for the opening pause. */
export function flowPoints(
  map: ResolvedMap,
  flow: Flow,
  index: number,
  position?: Point,
) {
  const step = flow[index];
  if (step.edge) {
    const ends = pathEnds(map.edges[step.edge].path);
    const [from, to] = step.reverse ? [ends[1], ends[0]] : ends;
    return { from, to, jump: position && jumpSegment(position, from) };
  }
  const target = waitingPoint(map, flow, index, position);
  const jump = position && jumpSegment(position, target);
  const at = position && !jump ? position : target;
  return { from: at, to: at, jump };
}

function waitingPoint(
  map: ResolvedMap,
  flow: Flow,
  index: number,
  position?: Point,
): Point {
  const step = flow[index];
  if (position && flow[index - 1].node === step.node) return position;
  const next = flow[index + 1];
  if (next?.edge) {
    const edge = map.edges[next.edge];
    if ((next.reverse ? edge.to : edge.from) === step.node) {
      return pathEnds(edge.path)[next.reverse ? 1 : 0];
    }
  }
  const node = map.nodes[step.node];
  const { cx, cy, b } = outline(shape(map, node), node.box);
  return [cx, cy - b];
}

/** The same short-jump rule applies when initially planning and retargeting. */
function jumpSegment(from: Point, to: Point) {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return distance < 2
    ? undefined
    : {
        type: "jump" as const,
        duration: Math.max(120, distance / 0.28),
        from,
        to,
      };
}
