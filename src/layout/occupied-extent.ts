import { nodeText } from "../schema/node-positions.js";
import { iconSpace } from "../schema/viewport.js";
import type { SourceMap, ResolvedMap } from "../schema.js";
import type { LayoutBox, LayoutResult } from "./types.js";
import type { TextMeasurement } from "./text-measurement.js";
import type { Circle, Vec } from "./stages/plane.js";
import { bounds } from "./geometry.js";
import {
  calloutAnchors,
  nodeStepAnchors,
  STEP_RADIUS,
  TEXT,
} from "./node-attachments.js";

/** Bounds of all nonempty base/scenario labels and tags, at their drawn positions. */
export type NodeTextMeasurer = (node: string) => readonly TextMeasurement[];
type Part = { id: string; box: LayoutBox; circle?: Circle };
export interface OccupiedExtent {
  /** Union of the attachment rectangle and every reachable attached element. */
  box: LayoutBox;
  /** Individual shapes preserve diagnostic ids for hand drawings. */
  parts: Part[];
  /** Estimated if any supplied variant is estimated; absent input is unmeasured. */
  textMeasurement: TextMeasurement["measurement"] | "unmeasured";
}

export const boxesOf = (map: ResolvedMap) =>
  Object.fromEntries(Object.entries(map.nodes).map(([id, n]) => [id, n.box]));

/** Node geometry at a displayed text size; arrow attachment boxes stay intact. */
export function occupiedExtents(
  map: ResolvedMap,
  size: number,
  measure?: NodeTextMeasurer,
): Record<string, OccupiedExtent> {
  return occupiedNodeExtents(map, size, boxesOf(map), measure);
}

/** Candidate boxes use the same attachment geometry as resolved drawings. */
export function occupiedNodeExtents(
  map: Pick<SourceMap, "scenarios" | "callouts" | "nodes" | "kinds">,
  size: number,
  boxes: LayoutResult["nodes"],
  measure?: NodeTextMeasurer,
): Record<string, OccupiedExtent> {
  const parts: Record<string, Part[]> = Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => [id, [{ id: `node:${id}`, box }]]),
  );
  // Automatic boxes contain the icon. A smaller authored box stays fixed.
  if (map.kinds)
    for (const [id, box] of Object.entries(boxes)) {
      if (!iconSpace(map, map.nodes[id])) continue;
      const icon = nodeText(
        map,
        { ...map.nodes[id], box },
        (12.5 * size) / 10.5,
      ).icon;
      if (icon[0] + icon[2] > box[0] + box[2] || icon[3] > box[3])
        parts[id].push({ id: `icon:${id}`, box: icon });
    }
  const circle = (node: string, id: string, at: Vec, r: number) =>
    parts[node].push({
      id,
      box: [at[0] - r, at[1] - r, 2 * r, 2 * r],
      circle: { at, radius: r },
    });
  for (const step of nodeStepAnchors(map, size, boxes))
    circle(step.node, step.id, step.at, (STEP_RADIUS / TEXT) * size);
  for (const callout of calloutAnchors(map, size, boxes))
    circle(callout.node, callout.id, callout.at, callout.radius);
  return Object.fromEntries(
    Object.entries(parts).map(([id, shapes]) => [
      id,
      nodeExtent(id, shapes, measure?.(id)),
    ]),
  );
}

/** Nonempty variants occur in the same scenario order in every drawing. */
export const nodeTextId = (node: string, index: number) =>
  `node-text:${node}:${index}`;

function nodeExtent(
  node: string,
  attachments: Part[],
  texts?: readonly TextMeasurement[],
): OccupiedExtent {
  const parts = [
    ...attachments,
    ...(texts ?? []).map((text, index) => ({
      id: nodeTextId(node, index),
      box: text.box,
    })),
  ];
  return {
    box: bounds(parts.map((part) => part.box)),
    parts,
    textMeasurement: !texts
      ? "unmeasured"
      : texts.some((text) => text.measurement === "estimated")
        ? "estimated"
        : "measured",
  };
}
