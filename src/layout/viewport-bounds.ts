import type {
  LayoutBox,
  LayoutGraph,
  LayoutPoint,
  LayoutResult,
} from "./types.js";
import type { occupiedNodeExtents } from "./occupied-extent.js";
import { bounds, midpoint } from "./geometry.js";
import { stepBox } from "./node-attachments.js";

/** Half the widest reachable stroke in concept-map.css. A highlighted
 * node uses 2.6 units. Lanes and frames use the same one-unit stroke. */
const NODE_OUTLINE = 1.3;
const BAND_OUTLINE = 0.5;

function paintedBoxes(boxes: LayoutBox[], extra: number): LayoutBox[] {
  if (extra <= 0) return boxes;
  return boxes.map(([x, y, w, h]) => [
    x - extra,
    y - extra,
    w + 2 * extra,
    h + 2 * extra,
  ]);
}

/** Enclose all paint, counting space already reserved by drawingSpace once. */
export function viewportBounds(
  graph: LayoutGraph,
  result: LayoutResult,
  frames: Record<string, LayoutBox>,
  badges: Record<string, LayoutPoint>,
  nodes: ReturnType<typeof occupiedNodeExtents>,
  padding: number,
  size?: number,
): LayoutBox {
  const boxes = [
    ...Object.values(nodes).map((extent) => extent.box),
    // Stroke the node rectangle alone, never its overhanging text.
    ...(padding < NODE_OUTLINE
      ? paintedBoxes(Object.values(result.nodes), NODE_OUTLINE - padding)
      : []),
    ...paintedBoxes(
      [...Object.values(result.lanes), ...Object.values(frames)],
      BAND_OUTLINE - padding,
    ),
    ...Object.values(badges).map((at) => stepBox(at, padding, size)),
  ];
  for (const e of graph.edges) {
    const r = result.edges[e.id];
    boxes.push(...r.points.map(([x, y]): LayoutBox => [x, y, 0, 0]));
    if (e.label) {
      const p = r.label ?? midpoint(r.points);
      boxes.push([
        p[0] - e.label.width / 2,
        p[1] - e.label.height / 2,
        e.label.width,
        e.label.height,
      ]);
    }
  }
  return bounds(boxes);
}
