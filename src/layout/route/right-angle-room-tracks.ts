import type { LayoutPoint, LayoutResult, LayoutBox } from "../types.js";
import type { ChannelProblem } from "./channel-layout.js";
import type { Obstacle } from "./channel-grid.js";
import { stepExtent } from "../node-attachments.js";

export type RoomEdge = ChannelProblem["edges"][number];
type End = "from" | "to";
const other = (end: End): End => (end === "from" ? "to" : "from");

function pair(a: RoomEdge, b: RoomEdge) {
  return (
    (a.from.id === b.from.id && a.to.id === b.to.id) ||
    (a.from.id === b.to.id && a.to.id === b.from.id)
  );
}

function trackSlots(mates: { candidate: RoomEdge }[], scale: number) {
  const pitch = Math.max(12 * scale, 2 * stepExtent(10.5 * scale));
  const slots = [0];
  for (let i = 1; i < mates.length; i++)
    slots.push(
      slots[i - 1] +
        (pair(mates[i - 1].candidate, mates[i].candidate) ? pitch : 6 * scale),
    );
  return slots;
}

function trackWalls(
  id: string,
  points: LayoutPoint[],
  gap: number,
  reserve: number,
  overlap: number,
): Obstacle[] {
  return points.slice(1).flatMap(([x, y], i) => {
    const [u, v] = points[i];
    const along = x === u ? 1 : 0;
    // Permit a track exactly at the measured separation, and do not extend a
    // directional reservation beyond the projection of the older run.
    const margin = gap - 1e-7;
    const dx = !reserve || along === 1 ? margin : 0;
    const dy = !reserve || along === 0 ? margin : 0;
    const box: LayoutBox = [
      Math.min(x, u) - dx,
      Math.min(y, v) - dy,
      Math.abs(x - u) + 2 * dx,
      Math.abs(y - v) + 2 * dy,
    ];
    const wall = { id: "track:" + id + ":" + i, box };
    const walls: Obstacle[] = [];
    const length = Math.abs(x - u) + Math.abs(y - v);
    if (!reserve || length > overlap)
      walls.push({ ...wall, ...(reserve ? { along } : {}) });
    if (reserve === 2) {
      const cross: LayoutBox = [Math.min(x, u), Math.min(y, v), 0, 0];
      cross[along + 2] = length;
      walls.push({ ...wall, box: cross, along: along === 0 ? 1 : 0 });
    }
    return walls;
  });
}

export function roomTracks(
  edges: readonly RoomEdge[],
  scale: number,
  reserve: number,
) {
  const previous: { edge: RoomEdge; points: LayoutPoint[] }[] = [];
  const blocking = (edge: RoomEdge): Obstacle[] =>
    previous.flatMap(({ edge: prior, points }) => {
      const paired = pair(edge, prior);
      if (!paired && !reserve) return [];
      return trackWalls(
        prior.id,
        points,
        (paired ? 12 : 6) * scale,
        reserve,
        16 * scale,
      );
    });
  return {
    blocking,
    offset: (edge: RoomEdge, end: End, nodes: LayoutResult["nodes"]) =>
      trackOffset(edges, scale, reserve, edge, end, nodes),
    add: (edge: RoomEdge, points: LayoutPoint[]) =>
      previous.push({ edge, points }),
  };
}

function trackOffset(
  edges: readonly RoomEdge[],
  scale: number,
  reserve: number,
  edge: RoomEdge,
  end: End,
  nodes: LayoutResult["nodes"],
): number {
  const terminal = edge[end];
  const axis =
    terminal.sides[0] === "left" || terminal.sides[0] === "right" ? 1 : 0;
  const mates = edges.flatMap((candidate) =>
    (["from", "to"] as const)
      .filter((where) => {
        const side = candidate[where];
        return (
          side.id === terminal.id &&
          side.sides[0] === terminal.sides[0] &&
          (reserve || pair(candidate, edge))
        );
      })
      .map((where) => ({ candidate, where })),
  );
  if (mates.length <= 1) return 0;
  const centre = (id: string) => nodes[id][axis] + nodes[id][axis + 2] / 2;
  mates.sort(
    (a, b) =>
      centre(a.candidate[other(a.where)].id) -
      centre(b.candidate[other(b.where)].id),
  );
  const rank = mates.findIndex(
    (mate) => mate.candidate === edge && mate.where === end,
  );
  const slots = trackSlots(mates, scale);
  return (
    centre(terminal.id) - terminal.point[axis] + slots[rank] - slots.at(-1)! / 2
  );
}
