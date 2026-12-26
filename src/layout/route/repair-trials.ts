import type { ResolvedMap } from "../../schema.js";
import type {
  LayoutBox,
  LayoutEdge,
  LayoutPoint,
  LayoutResult,
} from "../types.js";
import type { Contact } from "../stages/quality.js";
import { segmentRectGap } from "../stages/plane.js";
import { polylines } from "../stages/paths.js";
import { routeLayout } from "./channel-layout.js";
import { boxPorts } from "./right-angle-ports.js";
import { channelSpace } from "./right-angle-space.js";

const sides = ["top", "right", "bottom", "left"] as const;
const portPairs = [
  undefined,
  ...sides.flatMap((from) => sides.map((to) => ({ from, to }))),
];
const toPoint = ([x, y]: readonly [number, number]): [number, number] => [x, y];
export type TrialTier = "original" | "sides" | "detours";
type Space = ReturnType<typeof channelSpace>;

export function* obstructionTrials(
  map: ResolvedMap,
  edge: LayoutEdge,
  obstructed: readonly Contact[],
  attempt: () => boolean,
  tier: TrialTier,
) {
  const space = channelSpace(map);
  const [line, extra] = polylines(map.edges[edge.id].path, true);
  if (!line || extra || line.length < 2) return;
  const ports = boxPorts(map, edge.id, line.map(toPoint));
  const input: LayoutResult = {
    nodes: space.nodes,
    edges: { [edge.id]: { points: ports.map(space.toGrid) } },
    lanes: {},
  };
  const ids = obstructed.map(({ a }) => a.slice("node:".length));
  const walls = ids.flatMap((id) =>
    wallTrials(id, space, input.edges[edge.id].points),
  );
  const seen = new Set<string>();
  for (const candidate of channelTrials(
    edge,
    input,
    space,
    ids,
    walls,
    attempt,
    tier,
  )) {
    const key = JSON.stringify(candidate.edges[edge.id].points);
    if (seen.has(key)) continue;
    seen.add(key);
    yield space.restore(candidate);
  }
}

function* channelTrials(
  edge: LayoutEdge,
  original: LayoutResult,
  space: Space,
  obstructions: string[],
  walls: Space["nodes"][],
  attempt: () => boolean,
  tier: TrialTier,
) {
  if (tier === "original") {
    for (const points of seedPorts(edge, original, space, obstructions)) {
      if (!attempt()) return;
      const moved = { ...original, edges: { [edge.id]: { points } } };
      const route = routeLayout(
        { edges: [edge] },
        moved,
        space.nodes,
        space.viewBox,
      );
      if (route) yield route;
    }
    return;
  }
  for (const nodes of tier === "detours" ? walls : [space.nodes, ...walls]) {
    for (const pair of channelPairs(nodes === space.nodes, tier)) {
      if (!attempt()) return;
      const route = routeLayout(
        { edges: [edge] },
        original,
        nodes,
        space.viewBox,
        pair && { [edge.id]: pair },
      );
      if (route) yield route;
    }
  }
}

function seedPorts(
  edge: LayoutEdge,
  original: LayoutResult,
  space: Space,
  obstructions: string[],
) {
  return [
    original.edges[edge.id].points,
    ...alignedPorts(edge, space.nodes, obstructions),
  ];
}

function channelPairs(unrestricted: boolean, tier: TrialTier) {
  return unrestricted || tier === "detours" ? portPairs.slice(1) : [undefined];
}

function alignedPorts(
  edge: LayoutEdge,
  nodes: Space["nodes"],
  blocked: string[],
) {
  const from = nodes[edge.from],
    to = nodes[edge.to];
  if (!from || !to) return [];
  return ([0, 1] as const).flatMap((axis) => {
    const ends = facingEnds(from, to, axis);
    if (!ends) return [];
    const cross = 1 - axis;
    const low = Math.max(from[cross], to[cross]);
    const high = Math.min(
      from[cross] + from[cross + 2],
      to[cross] + to[cross + 2],
    );
    if (low >= high) return [];
    const boundaries = blocked.flatMap((id) => {
      const box = nodes[id];
      return box ? [box[cross], box[cross] + box[cross + 2]] : [];
    });
    const cuts = [
      ...new Set([low, ...boundaries.filter((x) => low < x && x < high), high]),
    ].sort((a, b) => a - b);
    return cuts.slice(1).map((end, i) => {
      const at = (cuts[i] + end) / 2;
      return ends.map((along): LayoutPoint =>
        axis === 0 ? [along, at] : [at, along],
      );
    });
  });
}

function facingEnds(from: LayoutBox, to: LayoutBox, axis: number) {
  const farFrom = from[axis] + from[axis + 2];
  const farTo = to[axis] + to[axis + 2];
  if (farFrom < to[axis]) return [farFrom, to[axis]];
  if (farTo < from[axis]) return [from[axis], farTo];
}

/** Shortest paths with the same ports can run on either side of the box.
 * Extend the obstruction to each boundary to expose both choices. */
function wallTrials(
  id: string,
  space: Space,
  line: LayoutResult["edges"][string]["points"],
) {
  const box = space.nodes[id];
  if (!box) return [];
  const { axis } = line.slice(1).reduce(
    (deepest, point, i) => {
      const previous = line[i];
      const depth = segmentRectGap(previous, point, box);
      return depth < deepest.depth
        ? {
            depth,
            axis:
              Math.abs(point[0] - previous[0]) <
              Math.abs(point[1] - previous[1])
                ? 0
                : 1,
          }
        : deepest;
    },
    { depth: Infinity, axis: 0 },
  );
  return [false, true].map((high) => {
    const wall: LayoutBox = [...box];
    if (high) wall[axis + 2] = space.viewBox[axis] - box[axis];
    else {
      wall[axis + 2] += wall[axis];
      wall[axis] = 0;
    }
    return { ...space.nodes, [id]: wall };
  });
}
