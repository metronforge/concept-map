import type { SourceMap } from "../../schema.js";
import { occupiedNodeExtents } from "../occupied-extent.js";
import type { LayoutResult } from "../types.js";
import type { Obstacles } from "./channel-grid.js";

/** Backgrounds stay traversable. Preserve the original box at each terminal. */
export function rightAngleObstacles(source: SourceMap, size: number) {
  return (nodes: LayoutResult["nodes"]) => {
    const extents = occupiedNodeExtents(source, size, nodes);
    const parts = Object.entries(extents).flatMap(([id, { parts }]) =>
      parts.map((part) => ({ ...part, id })),
    );
    const obstacles: Obstacles = (edge) =>
      parts.filter(
        (part) =>
          !part.circle ||
          (part.id !== edge?.from.id && part.id !== edge?.to.id),
      );
    return { obstacles };
  };
}
