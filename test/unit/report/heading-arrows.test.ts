import { expect, it } from "vitest";
import fc from "fast-check";
import { check } from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

type Box = [number, number, number, number];
const inputs = fc.record({
  direction: fc.constantFrom("down" as const, "right" as const),
  letters: fc.integer({ min: 1, max: 24 }),
  x: fc.integer({ min: 0, max: 300 }),
  y: fc.integer({ min: 0, max: 40 }),
  left: fc.integer({ min: -10, max: 10 }),
  ascent: fc.integer({ min: 6, max: 18 }),
  width: fc.integer({ min: 4, max: 140 }),
  height: fc.integer({ min: 4, max: 30 }),
  secondY: fc.integer({ min: 0, max: 40 }),
  segments: fc.integer({ min: 0, max: 2 }),
  reverse: fc.boolean(),
});
type Input = typeof inputs extends fc.Arbitrary<infer T> ? T : never;

function example(p: Input) {
  const map = ResolvedMapSchema.parse(fixture);
  map.direction = p.direction;
  map.lanes.client.label = "L".repeat(p.letters);
  Object.assign(map.lanes.client, { x: 12, w: 280 });
  map.frames.outer.label = "F".repeat(p.letters);
  map.frames.outer.box = [100, 0, 180, 100];
  map.edges.ab.label = { text: "arrow", at: [p.x, p.y] };
  // All headings lie strictly within x=0..300. The connecting vertical
  // segment is at a far side; only the horizontal spans can be nearest.
  const [start, end] = p.reverse ? [300, 0] : [0, 300];
  map.edges.ab.path = `M${start} ${p.y}`;
  if (p.segments > 0) map.edges.ab.path += ` H${end}`;
  if (p.segments > 1) map.edges.ab.path += ` V${p.secondY} H${start}`;
  const report = check(map, map, {
    measureLabel: (text, style) =>
      style.edge
        ? { width: p.width, height: p.height, left: p.left, ascent: p.ascent }
        : { width: text.length * 5, height: 12, ascent: 10 },
  });
  const headings: [string, Box][] = [
    [
      "heading:lane:client",
      [p.direction === "down" ? 16 : 22, 6, p.letters * 5, 12],
    ],
    ["heading:frame:outer", [272 - p.letters * 5, 6, p.letters * 5, 12]],
  ];
  return { report, headings };
}

function contact(a: string, b: string, gap: number) {
  if (gap >= 2.625) return [];
  return [
    {
      a,
      b,
      gap: Math.round((gap / 10.5) * 1000) / 1000,
      band: gap < -1.05 ? "defect" : "tight",
    },
  ];
}

// Independent interval projection: enumerate both ends on each axis.
function rectangleGap(a: Box, b: Box) {
  const ends = ([x, y, w, h]: Box) => [
    [x, x + w],
    [y, y + h],
  ];
  const aa = ends(a),
    bb = ends(b);
  return Math.max(
    ...aa.flatMap((axis, i) => [
      Math.min(...axis) - Math.max(...bb[i]),
      Math.min(...bb[i]) - Math.max(...axis),
    ]),
  );
}

// Catches omitted arrow contacts, lost left/ascent offsets, or using a
// heading's metrics for arrow text. No production geometry helper is used.
it("matches independent heading/arrow-text contacts with varied baseline metrics", () => {
  fc.assert(
    fc.property(inputs, (p) => {
      const { report, headings } = example(p);
      const arrow: Box = [p.x + p.left, p.y - p.ascent, p.width, p.height];
      expect(report.headings.labels).toEqual(
        headings.flatMap(([id, box]) =>
          contact(id, "label:ab", rectangleGap(box, arrow)),
        ),
      );
    }),
    { seed: 19406, numRuns: 100 },
  );
});

// Each horizontal span crosses the entire x extent of every heading.
// Above/below it, the distance is vertical. Inside it, the least move
// to escape is the distance to the nearest top/bottom edge (at most 6).
// Catches using only the first segment, ignoring a path, or reversing gaps.
it("matches independent heading/path contacts across every segment and direction", () => {
  fc.assert(
    fc.property(inputs, (p) => {
      const { report, headings } = example(p);
      const ys = [p.y, p.secondY].slice(0, p.segments);
      const gaps = ys.map((y) =>
        y < 6 ? 6 - y : y > 18 ? y - 18 : -Math.min(y - 6, 18 - y),
      );
      expect(report.headings.lines).toEqual(
        headings.flatMap(([id]) => contact(id, "line:ab", Math.min(...gaps))),
      );
    }),
    { seed: 19407, numRuns: 100 },
  );
});
