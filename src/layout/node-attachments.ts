import { shape, rim } from "../schema/outline.js";
import type { Vec } from "./stages/plane.js";
import type { SourceMap } from "../schema.js";
import type { LayoutBox, LayoutResult } from "./types.js";

/** Arrow-label size used by layout and rendering. */
export const TEXT = 10.5;
/** Rendered step-number radius at that size. */
export const STEP_RADIUS = 8;
export function stepRadius(size: number) {
  return (STEP_RADIUS / TEXT) * size;
}
/** Occupied radius includes the outer half of the 1.2-unit stroke. */
export function stepExtent(size: number) {
  return stepRadius(size) + 0.6;
}

/** Bounds before the caller adds its outer padding on every side.
 * Include any stroke that extends beyond the space already reserved. */
export function stepBox([x, y]: Vec, outerPadding = 0, size = TEXT): LayoutBox {
  const r = Math.max(stepRadius(size), stepExtent(size) - outerPadding);
  return [x - r, y - r, 2 * r, 2 * r];
}

/** Space between the centres of neighbouring numbers in a row, at TEXT. */
export const ROW_STEP = 20;

/** Node step numbers sit on their box's top edge. The k-th number of the
 * same node in a scenario sits k row steps further left, in step order; a
 * row that runs past the box is reported, never shrunk. The player and checker
 * project these box positions onto the same outline. */
export function nodeStepAnchors(
  map: Pick<SourceMap, "scenarios"> &
    Partial<Pick<SourceMap, "nodes" | "kinds">>,
  size: number,
  boxes: LayoutResult["nodes"],
) {
  const inset = (2 * size) / TEXT;
  const step = (ROW_STEP * size) / TEXT;
  return map.scenarios.flatMap((scenario, i) => {
    if (!scenario.display.nodeBadges) return [];
    const visits = new Map<string, number>();
    return scenario.steps.flatMap((s) => {
      if (s.edges.length || !s.current.length) return [];
      const node = s.current[0]!;
      const visit = visits.get(node) ?? 0;
      visits.set(node, visit + 1);
      const [x, y, w] = boxes[node]!;
      return [
        {
          id: `node-step:${i}:${s.id}`,
          node,
          scenario: i,
          at: rim(shape(map, map.nodes?.[node]), boxes[node], [
            x + w - inset - visit * step,
            y + inset,
          ]),
        },
      ];
    });
  });
}

/** Callout markers: always drawn, in a row rightwards from the first
 * target's top-left corner, one row step per earlier marker on that target,
 * scaled with the text like step numbers. The same outline projection
 * is used for rendering and checking. */
export function calloutAnchors(
  map: Pick<SourceMap, "callouts"> &
    Partial<Pick<SourceMap, "nodes" | "kinds">>,
  size: number,
  boxes: LayoutResult["nodes"],
) {
  const inset = (4 * size) / TEXT;
  const step = (ROW_STEP * size) / TEXT;
  const earlier = new Map<string, number>();
  return Object.entries(map.callouts).flatMap(([number, ids]) => {
    const node = ids[0]!;
    const place = earlier.get(node) ?? 0;
    earlier.set(node, place + 1);
    const box = boxes[node];
    if (!box) return [];
    return [
      {
        id: `callout:${number}`,
        node,
        at: rim(shape(map, map.nodes?.[node]), box, [
          box[0] + inset + place * step,
          box[1] + inset,
        ]),
        radius: (CALLOUT_RADIUS * size) / TEXT,
      },
    ];
  });
}

/** Rendered callout-marker radius at TEXT. */
export const CALLOUT_RADIUS = 8;
