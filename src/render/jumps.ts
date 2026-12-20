import { pathPen } from "../model/path.js";
import type { ResolvedMap } from "../schema.js";
import { parsePath } from "../schema/path-syntax.js";

const R = 4;

interface Stretch {
  id: string;
  axis: number;
  from: number;
  to: number;
  fixed: number;
  jumps: number[];
}

/** Only absolute straight commands can be split without changing their end. */
function collect(id: string, path: string, axes: Stretch[][]) {
  const segments = parsePath(path);
  const points = segments.map(pathPen());
  const lines: Stretch[] = [];
  segments.forEach(({ command }, index) => {
    if (!"HVL".includes(command)) return;
    const a = points[index - 1];
    const b = points[index];
    const axis = a[1] === b[1] ? 0 : 1;
    if (axis === 1 && a[0] !== b[0]) return;
    lines[index] = {
      id,
      axis,
      from: a[axis],
      to: b[axis],
      fixed: a[1 - axis],
      jumps: [],
    };
    axes[axis].push(lines[index]);
  });
  return { id, segments, lines };
}

function crosses(h: Stretch, v: Stretch) {
  return (
    h.id !== v.id &&
    (h.from - v.fixed) * (h.to - v.fixed) < 0 &&
    (v.from - h.fixed) * (v.to - h.fixed) < 0
  );
}

/** All scenarios share one drawing, including their hidden labels and badges. */
function exclusions(map: ResolvedMap) {
  const boxes = [...Object.values(map.nodes), ...Object.values(map.frames)];
  const marks = Object.values(map.edges).flatMap((e) => [e.label?.at, e.badge]);
  for (const s of map.scenarios)
    for (const badge of s.repeatBadges ?? []) marks.push(badge.at);
  return (x: number, y: number) =>
    boxes.some(
      ({ box: [l, t, w, h] }) => x >= l && x <= l + w && y >= t && y <= t + h,
    ) || marks.some((p) => p && Math.hypot(p[0] - x, p[1] - y) <= 12);
}

function hasRoom({ from, to, jumps }: Stretch, at: number) {
  return (
    Math.abs(from - at) >= R &&
    Math.abs(to - at) >= R &&
    jumps.every((p) => Math.abs(p - at) >= 2 * R)
  );
}

function addJump(map: ResolvedMap, line: Stretch, at: number) {
  if (map.edges[line.id].dashed || !hasRoom(line, at)) return false;
  line.jumps.push(at);
  return true;
}

/** Both positive directions sweep clockwise to bulge up or right. */
function arcs(line?: Stretch) {
  if (!line?.jumps.length) return "";
  const { from, to, fixed, jumps, axis } = line;
  const step = to > from ? R : -R;
  return jumps
    .sort((a, b) => (a - b) * step)
    .map((at) => {
      const end = axis ? [fixed, at + step] : [at + step, fixed];
      return `${"HV"[axis]}${at - step} A${R} ${R} 0 0 ${step > 0 ? 1 : 0} ${end.join(" ")} `;
    })
    .join("");
}

/** Override only the visible paths that jump. The map retains its routes. */
export function jumpPaths(map: ResolvedMap): Record<string, string> {
  const axes: Stretch[][] = [[], []];
  const routes = Object.entries(map.edges).map(([id, edge]) =>
    collect(id, edge.path, axes),
  );
  const blocked = exclusions(map);
  // Resolve competing crossings in map order, then draw in path order.
  for (const h of axes[0])
    for (const v of axes[1])
      if (crosses(h, v) && !blocked(v.fixed, h.fixed)) {
        if (!addJump(map, h, v.fixed)) addJump(map, v, h.fixed);
      }

  const paths: Record<string, string> = Object.create(null);
  for (const { id, segments, lines } of routes)
    if (lines.some((line) => line.jumps.length))
      paths[id] = segments
        .map(
          ({ command, values }, i) =>
            arcs(lines[i]) + command + values.join(" "),
        )
        .join(" ");
  return paths;
}
