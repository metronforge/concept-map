import { parsePath, type PathSegment } from "../schema/path-syntax.js";
export type Point = [number, number];

/** Track the pen across absolute, relative and close commands in one path. */
export function pathPen() {
  let point: Point = [0, 0],
    start = point;
  return ({ command, values }: PathSegment) => {
    const lower = command.toLowerCase();
    const [x, y] = command === lower ? point : [0, 0];
    if (lower === "z") point = [...start];
    else if (lower === "h") point = [x + values[0], point[1]];
    else if (lower === "v") point = [point[0], y + values[0]];
    else point = [x + values.at(-2)!, y + values.at(-1)!];
    if (lower === "m") start = point;
    return point;
  };
}

/** The endpoints a path draws between, read with the same SVG 2 grammar as
 * the geometry checker, so a path the checker accepts also plays. */
export function pathEnds(path: string): [Point, Point] {
  const advance = pathPen();
  let first: Point | undefined, last: Point | undefined;
  for (const segment of parsePath(path)) {
    last = advance(segment);
    first ??= [...last];
  }
  return [first!, last!];
}
