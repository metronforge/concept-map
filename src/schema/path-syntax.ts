/** One command of SVG path data with its numbers, e.g. `L` and `[10, 20]`. */
export interface PathSegment {
  command: string;
  values: number[];
}

const ARITY: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  a: 7,
  z: 0,
};
const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const FLAG = /[01]/y;
const SPACE = /[\x20\t\r\n\f]*/y;

function scanner(path: string) {
  const scan = {
    at: 0,
    fail(why: string): never {
      throw new Error(`Invalid SVG path (${why} at ${scan.at}): ${path}`);
    },
    match(re: RegExp) {
      re.lastIndex = scan.at;
      const m = re.exec(path);
      if (m) scan.at = re.lastIndex;
      return m?.[0];
    },
    /** Comma-wsp; true when it contained a comma. */
    separator() {
      scan.match(SPACE);
      if (path[scan.at] !== ",") return false;
      scan.at++;
      scan.match(SPACE);
      return true;
    },
    numberAhead() {
      NUMBER.lastIndex = scan.at;
      return NUMBER.test(path);
    },
    group(lower: string) {
      const values: number[] = [];
      for (let k = 0; k < ARITY[lower]; k++) {
        if (k > 0) scan.separator();
        const flag = lower === "a" && (k === 3 || k === 4);
        const token = scan.match(flag ? FLAG : NUMBER);
        if (token === undefined)
          scan.fail(flag ? "bad arc flag" : "number expected");
        values.push(Number(token));
      }
      return values;
    },
  };
  return scan;
}

/** After a moveto, further coordinate pairs are implicit linetos. */
const implicit = (command: string, first: boolean) =>
  first || command.toLowerCase() !== "m"
    ? command
    : command === "m"
      ? "l"
      : "L";

/**
 * Parse SVG path data by the SVG 2 grammar, consuming every character.
 * Arc flags are single `0`/`1` characters, so compact arcs parse. Anything
 * else (stray punctuation, a missing initial moveto, bad flags, numbers
 * after `z`, a trailing comma) throws with the offending position.
 */
export function parsePath(path: string): PathSegment[] {
  const scan = scanner(path);
  const segments: PathSegment[] = [];
  scan.match(SPACE);
  if (scan.at === path.length) scan.fail("empty path");
  while (scan.at < path.length) {
    const command = path[scan.at];
    const lower = command.toLowerCase();
    if (!(lower in ARITY)) scan.fail(`unexpected “${command}”`);
    if (!segments.length && lower !== "m")
      scan.fail("path must start with a moveto");
    scan.at++;
    scan.match(SPACE);
    for (let first = true; ; first = false) {
      segments.push({
        command: implicit(command, first),
        values: scan.group(lower),
      });
      const comma = ARITY[lower] > 0 && scan.separator();
      if (ARITY[lower] && scan.numberAhead()) continue;
      if (comma) scan.fail("trailing comma");
      break;
    }
  }
  return segments;
}
