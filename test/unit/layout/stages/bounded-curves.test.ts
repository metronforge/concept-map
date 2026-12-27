import { expect, it } from "vitest";
import fc from "fast-check";
import { boundedPolylines } from "../../../../src/layout/stages/paths.js";
import { lineContacts } from "../../../../src/layout/stages/contacts.js";
import type { Drawn } from "../../../../src/layout/stages/drawn.js";
import type { Contact } from "../../../../src/layout/stages/quality.js";
import { FLATNESS } from "../../../../src/schema/path-geometry/flatten.js";
import type { Vec } from "../../../../src/layout/stages/plane.js";

function lineContactsGap(shapes: Drawn) {
  const out: number[] = [];
  lineContacts(shapes, (_list, _a, _b, g) => out.push(g));
  return out[0]!;
}

function segmentDistance(p: Vec, a: Vec, b: Vec) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l
    ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l))
    : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
const toChords = (p: Vec, lines: Vec[][]) =>
  Math.min(
    ...lines.flatMap((line) =>
      line.slice(1).map((q, k) => segmentDistance(p, line[k]!, q)),
    ),
  );

it("finds the curve inside a box that sixteen chords missed", () => {
  // x = 20 + 1000t, y = 100 + 10000(t − 17/32)²: at t = 17/32 the curve is at
  // (551.25, 100), inside the box.
  const path = "M20 2922.265625 Q520 -2390.234375 1020 2297.265625";
  expect(
    lineContactsGap({
      nodes: [{ id: "c", box: [545, 97, 12, 6] }],
      edges: [{ id: "e", from: "a", to: "b", ...boundedPolylines(path) }],
    } as unknown as Drawn),
  ).toBeLessThan(0);
});

const coordinate = fc.double({ min: -2000, max: 2000, noNaN: true });
const point = fc.tuple(coordinate, coordinate);

it("keeps every point of a Bézier curve within the bound of its chords", () => {
  fc.assert(
    fc.property(
      point,
      point,
      point,
      point,
      ([ax, ay], [bx, by], [cx, cy], [dx, dy]) => {
        const { lines, error } = boundedPolylines(
          `M${ax} ${ay}C${bx} ${by} ${cx} ${cy} ${dx} ${dy}`,
        );
        expect(error).toBeLessThanOrEqual(FLATNESS);
        if (!lines.length) return; // a curve that is a single point
        for (let i = 0; i <= 200; i++) {
          const t = i / 200,
            u = 1 - t;
          const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
          const p: Vec = [
            w[0]! * ax + w[1]! * bx + w[2]! * cx + w[3]! * dx,
            w[0]! * ay + w[1]! * by + w[2]! * cy + w[3]! * dy,
          ];
          expect(toChords(p, lines)).toBeLessThanOrEqual(error + 1e-6);
        }
      },
    ),
    { numRuns: 100 },
  );
});

it("keeps every point of a large arc within the bound of its chords", () => {
  fc.assert(
    fc.property(
      fc.double({ min: 1, max: 1e5, noNaN: true }),
      fc.double({ min: 1, max: 1e5, noNaN: true }),
      fc.boolean(),
      (rx, ry, sweep) => {
        // Half an ellipse from (−rx, 0) to (rx, 0), centred at the origin.
        const { lines, error } = boundedPolylines(
          `M${-rx} 0A${rx} ${ry} 0 0 ${sweep ? 1 : 0} ${rx} 0`,
        );
        for (let i = 0; i <= 100; i++) {
          const theta = Math.PI * (i / 100);
          const p: Vec = [
            -rx * Math.cos(theta),
            (sweep ? -1 : 1) * ry * Math.sin(theta),
          ];
          expect(toChords(p, lines)).toBeLessThanOrEqual(
            error + 1e-6 * Math.max(rx, ry),
          );
        }
      },
    ),
    { numRuns: 30 },
  );
});

it("reports a near miss as clear and a tangent box as touching", () => {
  // y = (x − 100)²/100 from x = 0 to 200: the lowest point is (100, 0).
  const path = "M0 100Q100 -100 200 100";
  const below = (depth: number) =>
    lineContactsGap({
      nodes: [{ id: "c", box: [95, -10 - depth, 10, 10] }],
      edges: [{ id: "e", from: "a", to: "b", ...boundedPolylines(path) }],
    } as unknown as Drawn);
  expect(below(-1)).toBeLessThan(0);
  expect(below(0)).toBeLessThanOrEqual(FLATNESS);
  expect(below(1)).toBeGreaterThan(1 - 2 * FLATNESS);
});
