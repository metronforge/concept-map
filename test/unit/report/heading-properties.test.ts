import { expect, it } from "vitest";
import fc from "fast-check";
import { check, type Contact } from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

type Box = [number, number, number, number];
const box = fc.tuple(
  fc.integer({ min: 0, max: 180 }),
  fc.integer({ min: 0, max: 40 }),
  fc.integer({ min: 4, max: 100 }),
  fc.integer({ min: 4, max: 80 }),
);
const inputs = fc.record({
  direction: fc.constantFrom("down" as const, "right" as const),
  letters: fc.integer({ min: 1, max: 24 }),
  width: fc.integer({ min: 12, max: 200 }),
  height: fc.integer({ min: 8, max: 180 }),
  a: box,
  b: box,
  visits: fc.array(fc.boolean(), { minLength: 1, maxLength: 6 }),
  badge: fc.tuple(
    fc.integer({ min: 0, max: 160 }),
    fc.integer({ min: 0, max: 40 }),
  ),
});

type Input = typeof inputs extends fc.Arbitrary<infer T> ? T : never;

function example(p: Input) {
  const raw = structuredClone(fixture);
  const map = ResolvedMapSchema.parse({
    ...raw,
    direction: p.direction,
    conceptScenario: "visit0",
    lanes: {
      client: {
        ...raw.lanes.client,
        label: "L".repeat(p.letters),
        x: 4,
        w: p.width,
        h: p.height,
      },
    },
    frames: {
      outer: {
        ...raw.frames.outer,
        label: "F".repeat(p.letters),
        box: [60, 0, p.width, p.height],
      },
    },
    nodes: { a: { ...raw.nodes.a, box: p.a }, b: { ...raw.nodes.b, box: p.b } },
    edges: { ab: { ...raw.edges.ab, badge: p.badge } },
    scenarios: p.visits.map((nodeBadges, i) => ({
      ...raw.scenarios[0],
      id: `visit${i}`,
      display: { ...raw.scenarios[0].display, nodeBadges },
      repeatBadges: [{ edge: "ab", step: "end", at: p.badge }],
    })),
  });
  // SVG anchors: lane starts at 16 (down) or x + 10 (right);
  // frame ends at its right edge - 8. Baseline 16, ascent 10.
  const headings: [string, Box][] = [
    [
      "heading:lane:client",
      [p.direction === "down" ? 16 : 14, 6, p.letters * 5, 12],
    ],
    [
      "heading:frame:outer",
      [52 + p.width - p.letters * 5, 6, p.letters * 5, 12],
    ],
  ];
  const report = check(map, map, {
    measureLabel: (text) => ({
      width: text.length * 5,
      height: 12,
      ascent: 10,
    }),
  });
  return { report, headings };
}

// Independent separating-axis oracle: project each box's four corners.
function rectangleGap(a: Box, b: Box) {
  const corners = ([x, y, w, h]: Box) => [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ];
  const distances = [0, 1].flatMap((axis) => {
    const aa = corners(a).map((c) => c[axis]);
    const bb = corners(b).map((c) => c[axis]);
    return [
      Math.min(...aa) - Math.max(...bb),
      Math.min(...bb) - Math.max(...aa),
    ];
  });
  return Math.max(...distances);
}

function contact(a: string, b: string, gap: number): Contact[] {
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

it("matches independent rectangle contacts for generated headings and members", () => {
  fc.assert(
    fc.property(inputs, (p) => {
      const { report, headings } = example(p);
      const nodes: [string, Box][] = [
        ["node:a", p.a],
        ["node:b", p.b],
      ];
      expect(report.headings.boxes).toEqual(
        headings.flatMap(([id, h]) =>
          nodes.flatMap(([node, b]) => contact(id, node, rectangleGap(h, b))),
        ),
      );
      expect(report.headings.headings).toEqual(
        contact(
          headings[0][0],
          headings[1][0],
          rectangleGap(headings[0][1], headings[1][1]),
        ),
      );
    }),
    { seed: 19402, numRuns: 100 },
  );
});

it("reports only ink outside its own lane or frame as clipping", () => {
  fc.assert(
    fc.property(inputs, (p) => {
      const { report, headings } = example(p);
      const expected = headings.flatMap(([id, [x, y, w, h]], i) => {
        const left = i === 0 ? 4 : 60;
        const clearance = [
          x - left,
          y,
          left + p.width - x - w,
          p.height - y - h,
        ];
        const gap = Math.min(...clearance);
        return gap < 0
          ? contact(id, i === 0 ? "lane:client" : "frame:outer", gap)
          : [];
      });
      expect(report.headings.clipping).toEqual(expected);
    }),
    { seed: 19403, numRuns: 100 },
  );
});

// Distance to the closest point, or the nearest side when the centre is inside.
function circleGap([cx, cy]: [number, number], [x, y, w, h]: Box) {
  const px = Math.max(x, Math.min(cx, x + w));
  const py = Math.max(y, Math.min(cy, y + h));
  if (px !== cx || py !== cy) return Math.hypot(cx - px, cy - py) - 8;
  return -8 - Math.min(cx - x, x + w - cx, cy - y, y + h - cy);
}

it("checks every arrow, repeat and enabled node badge against each heading", () => {
  fc.assert(
    fc.property(inputs, (p) => {
      const { report, headings } = example(p);
      const badges: [string, [number, number]][] = [
        ["step:ab", p.badge],
        ...p.visits.map((_, i): [string, [number, number]] => [
          `repeat:${i}:end`,
          p.badge,
        ]),
        ...p.visits.flatMap((enabled, i): [string, [number, number]][] =>
          enabled
            ? [[`node-step:${i}:start`, [p.a[0] + p.a[2] - 2, p.a[1] + 2]]]
            : [],
        ),
      ];
      expect(report.headings.steps).toEqual(
        headings.flatMap(([id, h]) =>
          badges.flatMap(([badge, at]) => contact(id, badge, circleGap(at, h))),
        ),
      );
    }),
    { seed: 19404, numRuns: 100 },
  );
});
