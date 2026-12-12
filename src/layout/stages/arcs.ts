import type { Vec } from "./plane.js";
import { flattenArc, type Flattened } from "./flatten.js";

/** SVG endpoint-to-centre conversion, followed by the same 16 chords as curves.
 * https://www.w3.org/TR/SVG/implnote.html#ArcConversionEndpointToCenter */
function arcGeometry(start: Vec, end: Vec, values: number[]) {
  const [rx, ry, rotation, large, sweep] = values;
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const rotate = (x: number, y: number): Vec => [
    cos * x - sin * y,
    sin * x + cos * y,
  ];
  const dx = (start[0] - end[0]) / 2,
    dy = (start[1] - end[1]) / 2;
  const ellipse = arcCentre(
    Math.abs(rx),
    Math.abs(ry),
    cos * dx + sin * dy,
    -sin * dx + cos * dy,
    large === sweep,
  );
  const offset = rotate(ellipse.rx * ellipse.cx, ellipse.ry * ellipse.cy);
  const from = Math.atan2(ellipse.y - ellipse.cy, ellipse.x - ellipse.cx);
  let span =
    Math.atan2(-ellipse.y - ellipse.cy, -ellipse.x - ellipse.cx) - from;
  if (sweep && span < 0) span += 2 * Math.PI;
  if (!sweep && span > 0) span -= 2 * Math.PI;
  return {
    ...ellipse,
    from,
    span,
    cos,
    sin,
    offset,
  };
}

/** Chords of an arc within the flatness bound, for checks. */
export function arcChords(start: Vec, end: Vec, values: number[]): Flattened {
  if (start[0] === end[0] && start[1] === end[1])
    return { points: [], error: 0 };
  if (!values[0] || !values[1]) return { points: [end], error: 0 };
  const arc = arcGeometry(start, end, values);
  if (
    ![arc.rx, arc.ry, arc.from, arc.span, ...arc.offset].every(Number.isFinite)
  )
    throw new Error("SVG path coordinates are not finite");
  const flat = flattenArc(arc.span, Math.max(arc.rx, arc.ry), (t) =>
    t === 1 ? end : pointAt(arc, start, end, t),
  );
  return flat;
}

function pointAt(
  arc: ReturnType<typeof arcGeometry>,
  start: Vec,
  end: Vec,
  t: number,
): Vec {
  const theta = arc.from + arc.span * t;
  const x = arc.rx * Math.cos(theta),
    y = arc.ry * Math.sin(theta);
  return [
    arc.cos * x - arc.sin * y + arc.offset[0] + (start[0] + end[0]) / 2,
    arc.sin * x + arc.cos * y + arc.offset[1] + (start[1] + end[1]) / 2,
  ];
}

/** Chord sampling stays fixed except when exact viewport bounds are requested. */
export function arcPoints(
  start: Vec,
  end: Vec,
  values: number[],
  extrema = false,
): Vec[] {
  if (start[0] === end[0] && start[1] === end[1]) return [];
  if (!values[0] || !values[1]) return [end];
  const arc = arcGeometry(start, end, values);
  return arcTimes(arc, extrema).map((t): Vec =>
    t === 1 ? end : pointAt(arc, start, end, t),
  );
}

function arcTimes(arc: ReturnType<typeof arcGeometry>, extrema: boolean) {
  const times = Array.from({ length: 16 }, (_, i) => (i + 1) / 16);
  if (!extrema) return times;
  // For each axis A*cos(theta)+B*sin(theta), extrema are atan2(B,A)+k*pi.
  const angles = [
    Math.atan2(-arc.ry * arc.sin, arc.rx * arc.cos),
    Math.atan2(arc.ry * arc.cos, arc.rx * arc.sin),
  ];
  const turn = 2 * Math.PI;
  for (const angle of angles)
    for (const theta of [angle, angle + Math.PI]) {
      const directed = (theta - arc.from) * Math.sign(arc.span);
      const distance = ((directed % turn) + turn) % turn;
      const t = distance / Math.abs(arc.span);
      if (t > 0 && t < 1) times.push(t);
    }
  return times.sort((a, b) => a - b);
}

function arcCentre(
  rx: number,
  ry: number,
  dx: number,
  dy: number,
  negative: boolean,
) {
  const scale = Math.max(1, Math.hypot(dx / rx, dy / ry));
  rx *= scale;
  ry *= scale;
  const x = dx / rx,
    y = dy / ry,
    length = x * x + y * y;
  const factor =
    (negative ? -1 : 1) * Math.sqrt(Math.max(0, (1 - length) / length));
  return { rx, ry, x, y, cx: factor * y, cy: -factor * x };
}
