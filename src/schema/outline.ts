type Kinds = { kinds?: Record<string, { shape?: string }> };
type Point = [number, number];
export function shape(map: Kinds, node?: { kind?: string }) {
  return node?.kind ? map.kinds?.[node.kind]?.shape : undefined;
}
export function mark(s?: string) {
  return s === "initial" || s === "final" || s === "bar";
}

/** Every outline is a diamond or a rounded rectangle (including discs).
 * a and b are half extents. An authored disc is inscribed, never stretched. */
export function outline(
  s: string | undefined,
  [x, y, w, h]: readonly number[],
) {
  const cx = x + w / 2,
    cy = y + h / 2,
    d = Math.min(w, h) / 2;
  const round = s === "circle" || s === "initial" || s === "final";
  return {
    cx,
    cy,
    a: round ? d : w / 2,
    b: round ? d : h / 2,
    r: round
      ? d
      : s === "rounded"
        ? Math.min(d, 18)
        : s === "box"
          ? Math.min(d, 5)
          : 0,
    diamond: s === "diamond",
  };
}
export type Outline = ReturnType<typeof outline>;

/** Signed distance from a point to the convex outline, negative inside. */
export function distance(
  { cx, cy, a, b, r, diamond }: Outline,
  [x, y]: readonly [number, number],
) {
  const u = Math.abs(x - cx),
    v = Math.abs(y - cy);
  if (diamond) return (u * b + v * a - a * b) / Math.hypot(a, b);
  const dx = u - a + r,
    dy = v - b + r;
  return (
    Math.hypot(Math.max(0, dx), Math.max(0, dy)) +
    Math.min(0, Math.max(dx, dy)) -
    r
  );
}

/** Project onto the closest side in the point's quadrant. */
export function rim(
  s: string | undefined,
  box: number[],
  p: Point,
  port = false,
): Point {
  // Box numbers retain their historical insets. Arrow ports follow the corners.
  if (!s || (!port && s === "box")) return p;
  const { cx, cy, a, b, r, diamond } = outline(s, box);
  const x = p[0] - cx,
    y = p[1] - cy,
    u = Math.abs(x),
    v = Math.abs(y);
  let dx, dy;
  if (diamond) {
    const t = Math.min(1, Math.max(0, (u * a + (b - v) * b) / (a * a + b * b)));
    dx = a * t;
    dy = b * (1 - t);
  } else {
    dx = Math.min(u, a - r);
    dy = Math.min(v, b - r);
    const length = Math.hypot(u - dx, v - dy);
    if (length) {
      dx += (r * (u - dx)) / length;
      dy += (r * (v - dy)) / length;
    } else if (a - u < b - v) dx = a;
    else dy = b;
  }
  return [cx + (x < 0 ? -dx : dx), cy + (y < 0 ? -dy : dy)];
}
