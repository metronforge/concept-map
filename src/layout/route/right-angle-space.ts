import type { ResolvedMap } from "../../schema.js";
import { viewport } from "../../schema/viewport.js";
import { boxesOf } from "../occupied-extent.js";
import type { LayoutBox, LayoutPoint, LayoutResult } from "../types.js";

/** The channel grid starts at zero. Required pins stay in drawing coordinates. */
export function channelSpace(drawing: ResolvedMap) {
  const [x, y, w, h] = viewport(drawing.viewBox);
  const viewBox: LayoutPoint = [w, h];
  const toGrid = ([a, b]: readonly [number, number]): LayoutPoint => [
    a - x,
    b - y,
  ];
  const toDrawing = ([a, b]: LayoutPoint): LayoutPoint => [a + x, b + y];
  const box = ([a, b, width, height]: LayoutBox): LayoutBox => [
    a - x,
    b - y,
    width,
    height,
  ];
  const nodes = boxesOf(drawing);
  const local = Object.fromEntries(
    Object.entries(nodes).map(([id, bounds]) => [id, box(bounds)]),
  );
  return {
    viewBox,
    nodes: local,
    toGrid,
    restore: restoreRoutes(nodes, toDrawing),
  };
}

function restoreRoutes(
  nodes: LayoutResult["nodes"],
  move: (point: LayoutPoint) => LayoutPoint,
) {
  return (result: LayoutResult): LayoutResult => ({
    ...result,
    nodes,
    edges: Object.fromEntries(
      Object.entries(result.edges).map(([id, route]) => [
        id,
        {
          points: route.points.map(move),
          ...(route.label && { label: move(route.label) }),
        },
      ]),
    ),
  });
}
