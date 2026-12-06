import type { SourceMap } from "../schema.js";
import type { LayoutResult } from "./types.js";
import type { Vec } from "./stages/plane.js";

/** Arrow-label size used by layout and rendering. */
export const TEXT = 10.5;
/** Rendered step-number radius at that size. */
export const STEP_RADIUS = 8;

/** Node step numbers intentionally sit on their box, but must not cover labels. */
export function nodeStepAnchors(
  map: Pick<SourceMap, "scenarios">,
  size: number,
  boxes: LayoutResult["nodes"],
) {
  const inset = (2 * size) / TEXT;
  return map.scenarios.flatMap((scenario, i) =>
    !scenario.display.nodeBadges
      ? []
      : scenario.steps.flatMap((step) => {
          if (step.edges.length || !step.current.length) return [];
          const [x, y, w] = boxes[step.current[0]];
          return [
            {
              id: `node-step:${i}:${step.id}`,
              node: step.current[0],
              at: [x + w - inset, y + inset] as Vec,
            },
          ];
        }),
  );
}
