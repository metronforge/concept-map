import { parsePath } from "../schema/path-syntax.js";
export type Point = [number, number];
/** The endpoints a path draws between, read with the same SVG 2 grammar as
 * the geometry checker, so a path the checker accepts also plays. */
export function pathEnds(path: string): [Point, Point] {
  let point: Point = [0, 0],
    start: Point = [0, 0],
    first: Point | undefined;
  for (const { command, values } of parsePath(path)) {
    const lower = command.toLowerCase();
    const relative = command === lower;
    if (lower === "z") {
      point = [...start];
      continue;
    }
    if (lower === "h")
      point = [values[0]! + (relative ? point[0] : 0), point[1]];
    else if (lower === "v")
      point = [point[0], values[0]! + (relative ? point[1] : 0)];
    else
      point = [
        values.at(-2)! + (relative ? point[0] : 0),
        values.at(-1)! + (relative ? point[1] : 0),
      ];
    if (lower === "m") {
      start = [...point];
      first ??= [...point];
    }
  }
  return [first!, point];
}
