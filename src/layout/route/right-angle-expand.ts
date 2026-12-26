import type { ResolvedMap, SourceMap } from "../../schema.js";
import { viewport } from "../../schema/viewport.js";
import { polylinePath } from "../geometry.js";
import { polylines } from "../stages/paths.js";
import type { LayoutBox } from "../types.js";

function openGaps(boxes: readonly LayoutBox[], axis: number): number[] {
  const ordered = [...boxes].sort((a, b) => a[axis] - b[axis]);
  let end = ordered[0]?.[axis] ?? 0;
  const gaps: number[] = [];
  for (const box of ordered) {
    const start = box[axis];
    if (start > end) gaps.push((end + start) / 2);
    end = Math.max(end, start + box[axis + 2]);
  }
  return gaps;
}

function expansion(
  drawing: ResolvedMap,
  pins: readonly LayoutBox[],
  axis: number,
  extra: number,
) {
  const gaps = openGaps(
    Object.values(drawing.nodes).map(({ box }) => box),
    axis,
  );
  const anchorLow = Math.min(...pins.map((box) => box[axis]));
  const anchorHigh = Math.max(...pins.map((box) => box[axis] + box[axis + 2]));
  const eligible = gaps.filter((gap) => gap < anchorLow || gap > anchorHigh);
  const step = extra / (eligible.length + 1);
  const move = (at: number) =>
    at +
    step *
      eligible.reduce(
        (offset, gap) =>
          offset +
          (gap < anchorLow && pins.length
            ? -Number(at < gap)
            : Number(at > gap)),
        0,
      );
  return { move, margin: step / 2 };
}

export function expandedDrawing(
  source: SourceMap,
  map: ResolvedMap,
  factors: readonly [number, number],
): ResolvedMap {
  const [x, y, w, h] = viewport(map.viewBox);
  const pins = (source.layout?.hints ?? []).flatMap((hint) =>
    hint.kind === "pin" && hint.strength === "required"
      ? [map.nodes[hint.node].box]
      : [],
  );
  const a = expansion(map, pins, 0, w * factors[0]);
  const b = expansion(map, pins, 1, h * factors[1]);
  const resize = (box: LayoutBox): LayoutBox => [
    a.move(box[0]),
    b.move(box[1]),
    a.move(box[0] + box[2]) - a.move(box[0]),
    b.move(box[1] + box[3]) - b.move(box[1]),
  ];
  return {
    ...map,
    ...translate(map, a.move, b.move),
    ...resizeContainers(map, resize),
    viewBox: [
      a.move(x) - a.margin,
      b.move(y) - b.margin,
      w * (1 + factors[0]),
      h * (1 + factors[1]),
    ],
  };
}

function translate(
  map: ResolvedMap,
  moveX: (x: number) => number,
  moveY: (y: number) => number,
) {
  const nodes = Object.fromEntries(
    Object.entries(map.nodes).map(([id, node]) => [
      id,
      {
        ...node,
        box: [
          moveX(node.box[0]),
          moveY(node.box[1]),
          node.box[2],
          node.box[3],
        ] as LayoutBox,
      },
    ]),
  );
  const edges = Object.fromEntries(
    Object.entries(map.edges).map(([id, edge]) => [
      id,
      {
        ...edge,
        path: polylines(edge.path, true)
          .map((line) =>
            polylinePath(line.map(([u, v]) => [moveX(u), moveY(v)])),
          )
          .join(" "),
      },
    ]),
  );
  return { nodes, edges };
}

function resizeContainers(
  map: ResolvedMap,
  resize: (box: LayoutBox) => LayoutBox,
) {
  const frames = Object.fromEntries(
    Object.entries(map.frames).map(([id, frame]) => [
      id,
      { ...frame, box: resize(frame.box) },
    ]),
  );
  const lanes = Object.fromEntries(
    Object.entries(map.lanes).map(([id, lane]) => [
      id,
      expandedLane(lane, resize),
    ]),
  );
  return { frames, lanes };
}

function expandedLane(
  lane: ResolvedMap["lanes"][string],
  resize: (box: LayoutBox) => LayoutBox,
) {
  const [x, y, w, h] = resize([lane.x ?? 0, lane.y, lane.w ?? 0, lane.h]);
  return {
    ...lane,
    y,
    h,
    ...(lane.x === undefined ? {} : { x }),
    ...(lane.w === undefined ? {} : { w }),
  };
}
