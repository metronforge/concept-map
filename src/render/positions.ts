import type { ResolvedMap } from "../schema.js";
import { badgeRowPoint } from "../model/badge-row.js";
type Box = ResolvedMap["nodes"][string]["box"];

export function calloutPoint(box: Box, place = 0, size?: number) {
  return badgeRowPoint(box, place, "left", size);
}
