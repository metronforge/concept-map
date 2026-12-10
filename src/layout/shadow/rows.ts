import type { SourceMap } from "../../schema.js";
import { statedHints } from "../hints.js";
import { exactTicks } from "../relations/space.js";
import type { StatedHint } from "../types.js";
export { hintRows, type Row } from "../placement-rows.js";

export function unsupportedPaths(
  map: SourceMap,
  shadowEnvelopes = true,
): readonly string[] {
  const paths =
    shadowEnvelopes && Object.keys(map.lanes).length ? ["lanes"] : [];
  for (const hint of statedHints(map)) {
    if (hint.strength !== "required") continue;
    if (shadowEnvelopes && (hint.kind === "free" || hint.kind === "side"))
      paths.push(hint.path);
    if (
      hint.kind === "pin" &&
      hint.at.some((value) => exactTicks(2 * value) === undefined)
    )
      paths.push(hint.path);
  }
  return Object.freeze(paths);
}

export function rowCount(hint: StatedHint) {
  switch (hint.kind) {
    case "between":
      return hint.axes.length;
    case "pin":
      return 2;
    case "align":
    case "sameRank":
      return hint.nodes.length - 1;
    case "equalSpacing":
      return 2 * hint.nodes.length - 3;
    default:
      return 1;
  }
}
