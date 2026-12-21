import type { LayoutProblem } from "./problem.js";
import { gridNearest, gridUp } from "./math/space.js";
import type { LayoutBox, LayoutResult } from "./types.js";

/** Reuse proposed positions. Every route is built with the dimensions
 * approved by the measured problem, even if the engine resized a node. */
export function statedProposal(
  problem: LayoutProblem,
  proposal: LayoutResult["nodes"],
) {
  const approved = new Map(problem.nodes.map((node) => [node.id, node]));
  const entries = Object.entries(proposal);
  if (entries.length !== approved.size) return undefined;
  const boxes: [string, LayoutBox][] = [];
  for (const [id, [x, y]] of entries) {
    const node = approved.get(id);
    if (!node) return undefined;
    boxes.push([
      id,
      [gridNearest(x), gridNearest(y), gridUp(node.width), gridUp(node.height)],
    ]);
  }
  return { boxes: Object.fromEntries(boxes) };
}
