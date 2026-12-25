import type { SourceMap } from "../schema.js";
/** Display bounds in mathematical map coordinates; legacy pairs start at zero. */
export function viewport(
  value: readonly [number, number] | readonly [number, number, number, number],
): [number, number, number, number] {
  return value.length === 2 ? [0, 0, value[0], value[1]] : [...value];
}

/** Width of the icon viewport, plus the gap before node text. */
export const iconSize = 20;
export const iconSlot = iconSize + 6;
export function iconSpace(
  map: Pick<SourceMap, "kinds">,
  node: { kind?: string },
) {
  return node.kind && map.kinds?.[node.kind]?.icon ? iconSlot : 0;
}

/** A nested SVG clips even a custom path to this viewport. */
export function iconBox([x, y, , h]: number[]): [
  number,
  number,
  number,
  number,
] {
  return [x + 10, y + (h - iconSize) / 2, iconSize, iconSize];
}
