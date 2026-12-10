import { ResultRejectedError } from "./errors.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";

/** Alignment may move boxes, but their attachments come from measurement. */
export function requireRankAttachments(
  problem: LayoutProblem,
  result: LayoutResult,
  placer: string,
) {
  for (const { id, width, height } of problem.nodes) {
    const box = result.nodes[id];
    if (box?.[2] !== width || box?.[3] !== height)
      throw new ResultRejectedError({
        placer,
        constraint: "sameRank",
        message: `The proposed dimensions for ${id} differ from its measurement`,
      });
  }
}
