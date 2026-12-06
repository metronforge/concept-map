import type { SourceMap, ResolvedMap } from "../schema.js";
import type { LayoutBox, LayoutResult } from "./types.js";
import type { TextMeasurement } from "./text-measurement.js";
import { bounds } from "./geometry.js";
import { nodeStepAnchors, STEP_RADIUS, TEXT } from "./node-attachments.js";

/** Bounds of all nonempty base/scenario labels and tags, at their drawn positions. */
export type NodeTextMeasurer = (node: string) => readonly TextMeasurement[];
type Part = { id: string; box: LayoutBox };
interface OccupiedExtent {
  /** Union of the attachment rectangle and every reachable attached element. */
  box: LayoutBox;
  /** Individual shapes preserve diagnostic ids for hand drawings. */
  parts: Part[];
  /** Estimated if any supplied variant is estimated; absent input is unmeasured. */
  textMeasurement: TextMeasurement["measurement"] | "unmeasured";
}

/** Node geometry at a displayed text size; arrow attachment boxes stay intact. */
export function occupiedExtents(
  map: ResolvedMap,
  size: number,
  measure?: NodeTextMeasurer,
): Record<string, OccupiedExtent> {
  return occupiedNodeExtents(
    map,
    size,
    Object.fromEntries(
      Object.entries(map.nodes).map(([id, node]) => [id, node.box]),
    ),
    measure,
  );
}

/** Candidate boxes use the same attachment geometry as resolved drawings. */
export function occupiedNodeExtents(
  map: Pick<SourceMap, "scenarios" | "callouts">,
  size: number,
  boxes: LayoutResult["nodes"],
  measure?: NodeTextMeasurer,
): Record<string, OccupiedExtent> {
  const parts: Record<string, Part[]> = Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => [id, [{ id: `node:${id}`, box }]]),
  );
  const circle = (node: string, id: string, x: number, y: number, r: number) =>
    parts[node].push({ id, box: [x - r, y - r, 2 * r, 2 * r] });
  for (const step of nodeStepAnchors(map, size, boxes))
    circle(step.node, step.id, ...step.at, (STEP_RADIUS / TEXT) * size);
  for (const [number, ids] of Object.entries(map.callouts)) {
    const node = boxes[ids[0]];
    if (!node) continue;
    const [x, y] = node;
    circle(ids[0], `callout:${number}`, x + 4, y + 4, 8);
  }
  return Object.fromEntries(
    Object.entries(parts).map(([id, shapes]) => [
      id,
      nodeExtent(id, shapes, measure?.(id)),
    ]),
  );
}

function nodeExtent(
  node: string,
  attachments: Part[],
  texts?: readonly TextMeasurement[],
): OccupiedExtent {
  const parts = [
    ...attachments,
    ...(texts ?? []).map((text, index) => ({
      id: `node-text:${node}:${index}`,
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
