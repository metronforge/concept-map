import type { NodeTextMeasurer } from "../occupied-extent.js";
import type { ResolvedMap } from "../../schema.js";
import type { LayoutPoint, LayoutBox } from "../types.js";
import { polylines } from "./paths.js";
import { clearOf } from "./badge-placement.js";
import { nodeSteps, TEXT } from "./drawn.js";
import { occupiedExtents } from "../occupied-extent.js";
import { labelBox } from "./number-placement.js";
export function labelObstacles(
  map: ResolvedMap,
  measure?: NodeTextMeasurer,
  textSize = TEXT,
) {
  const entries = Object.entries(map.edges);
  const boxes = Object.fromEntries(
    entries.flatMap(([id, edge]) =>
      edge.label?.text
        ? [[id, labelBox(edge.label.at, map.measurement!.labels[id], 0)]]
        : [],
    ),
  );
  const nodes = Object.values(occupiedExtents(map, textSize, measure)).map(
    (node) => node.box,
  );
  const lines = Object.fromEntries(
    entries.map(([id, edge]) => [
      id,
      polylines(edge.path).flatMap((line) =>
        line.slice(1).map((end, i) => [line[i], end] as const),
      ),
    ]),
  );
  const nodePoints = nodeSteps(map, textSize).map((step): LayoutPoint => [
    ...step.at,
  ]);
  const steps = [
    ...entries.flatMap(([, edge]) => (edge.badge ? [edge.badge] : [])),
    ...map.scenarios.flatMap((s) => (s.repeatBadges ?? []).map((b) => b.at)),
    ...nodePoints,
  ];
  return {
    boxes,
    nodes,
    lines,
    steps: clear(steps, textSize),
    nodePoints: clear(nodePoints, textSize),
  };
}

const clear =
  (points: LayoutPoint[], textSize: number) =>
  (box: LayoutBox, paint: LayoutBox) =>
    points.every(
      (p) =>
        clearOf(p, box, 4, textSize) && clearOf(p, paint, 1 / 64, textSize),
    );
