import type { ResolvedMap, SourceMap } from "../../schema.js";

const tested = { boxes: 60, arrows: 70 };

export function sizeWarning(map: SourceMap | ResolvedMap) {
  const boxes = Object.keys(map.nodes).length;
  const arrows = Object.keys(map.edges).length;
  if (boxes <= tested.boxes && arrows <= tested.arrows) return;
  const counts = `${boxes} ${boxes === 1 ? "box" : "boxes"} and ${arrows} ${arrows === 1 ? "arrow" : "arrows"}`;
  return {
    code: "map-too-large" as const,
    path: boxes > tested.boxes ? "nodes" : "edges",
    message: `${counts} are more than the tested ${tested.boxes} and ${tested.arrows}. The drawing can be slow or hard to read. Split the map, or show only the part that a story needs.`,
  };
}
