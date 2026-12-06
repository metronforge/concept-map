import { expect, test } from "vitest";
import fc from "fast-check";
import { nodeOverlaps } from "../../../src/layout/stages/node-overlaps.js";
import { check, describeDefects, layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { ResolvedMapSchema, SourceMapSchema } from "../../../src/schema";
import type { ResolvedMap } from "../../../src/schema.js";

type Box = [number, number, number, number];
const drawn = (boxes: Record<string, Box>) =>
  ({
    nodes: Object.fromEntries(
      Object.entries(boxes).map(([id, box]) => [id, { box }]),
    ),
  }) as unknown as ResolvedMap;
const a: Box = [0, 0, 64, 32];

test("overlap needs shared width and height above 1/128 unit", () => {
  const cases: [Box, number][] = [
    [[100, 0, 64, 32], 0], // disjoint
    [[64, 0, 64, 32], 0], // touching edge
    [[64, 32, 64, 32], 0], // touching corner
    [[64 - 1 / 128, 0, 64, 32], 0], // within tolerance
    [[64 - 1 / 64, 0, 64, 32], 1], // just beyond it
    [[32, 16, 64, 32], 1], // partial
    [[8, 8, 16, 16], 1], // contained
    [[0, 0, 64, 32], 1], // identical
  ];
  for (const [b, count] of cases)
    expect(nodeOverlaps(drawn({ a, b })), JSON.stringify(b)).toHaveLength(
      count,
    );
  expect(nodeOverlaps(drawn({ a, b: [32, 16, 64, 32] }))).toEqual([
    { pair: ["a", "b"], box: [32, 16, 32, 16] },
  ]);
});

test("overlaps do not change when the drawing is translated", () => {
  const box = fc.tuple(
    fc.integer({ min: -200, max: 200 }),
    fc.integer({ min: -200, max: 200 }),
    fc.integer({ min: 1, max: 120 }),
    fc.integer({ min: 1, max: 120 }),
  );
  fc.assert(
    fc.property(box, box, fc.integer({ min: -500, max: 500 }), (p, q, d) => {
      const moved = (b: Box): Box => [b[0] + d, b[1] - d, b[2], b[3]];
      const before = nodeOverlaps(drawn({ p, q }));
      const after = nodeOverlaps(drawn({ p: moved(p), q: moved(q) }));
      expect(after.map((o) => o.pair)).toEqual(before.map((o) => o.pair));
      expect(after.map((o) => [o.box[2], o.box[3]])).toEqual(
        before.map((o) => [o.box[2], o.box[3]]),
      );
    }),
  );
});

const pinned = (at: [number, number][]) =>
  SourceMapSchema.parse({
    format: 3,
    id: "pins",
    title: "Pins",
    layers: { l: { label: "L" } },
    nodes: { a: { label: "A", layer: "l" }, b: { label: "B", layer: "l" } },
    edges: {},
    scenarios: [
      { id: "s", label: "S", steps: [{ id: "t", title: "T", text: "" }] },
    ],
    layout: {
      hints: at.map((p, i) => ({
        kind: "pin",
        node: i ? "b" : "a",
        at: p,
        strength: "required",
      })),
    },
  });

const coordinate = fc.integer({ min: -51200, max: 51200 }).map((n) => n / 256);
const extent = fc.integer({ min: 256, max: 30720 }).map((n) => n / 256);
const generatedBox = fc.tuple(coordinate, coordinate, extent, extent);

// Independent interval predicate: test opposing endpoints, without the
// checker's intersection rectangle or its tolerance constant. Extents >= 1.
function sharesArea(p: Box, q: Box): boolean {
  return [0, 1].every(
    (axis) =>
      p[axis] + p[axis + 2] > q[axis] + 1 / 128 &&
      q[axis] + q[axis + 2] > p[axis] + 1 / 128,
  );
}

function overlapReport(p: Box, q: Box) {
  const source = pinned([]);
  const resolved = ResolvedMapSchema.parse({
    ...source,
    // Generated origins reach -200; paired boxes reach at most 440.
    viewBox: [-300, -300, 1000, 1000],
    nodes: {
      a: { ...source.nodes.a, box: p },
      b: { ...source.nodes.b, box: q },
    },
  });
  return check(source, resolved);
}

test("check agrees with independent endpoint inequalities on generated boxes", () => {
  fc.assert(
    fc.property(generatedBox, generatedBox, (p, q) => {
      const report = overlapReport(p, q);
      const expected = sharesArea(p, q) ? [["a", "b"]] : [];
      expect(report.overlaps.map((overlap) => overlap.pair)).toEqual(expected);
      expect(report.hard).toBe(expected.length);
    }),
    { seed: 227, numRuns: 200 },
  );
});

test("each overlap axis independently excludes equality and smaller depths", () => {
  fc.assert(
    fc.property(generatedBox, ([x, y, width, height]) => {
      // MC/DC for width > tolerance && height > tolerance:
      // (3,3) vs (2,3) ticks, and (3,3) vs (3,2) ticks.
      // All nine partitions run for every generated origin and size.
      for (const dx of [1, 2, 3])
        for (const dy of [1, 2, 3]) {
          const p: Box = [x, y, width, height];
          const q: Box = [
            x + width - dx / 256,
            y + height - dy / 256,
            width,
            height,
          ];
          const report = overlapReport(p, q);
          const expected = dx === 3 && dy === 3;
          expect(sharesArea(p, q)).toBe(expected);
          expect(report.overlaps).toEqual(
            expected
              ? [{ pair: ["a", "b"], box: [q[0], q[1], 3 / 256, 3 / 256] }]
              : [],
          );
          expect(report.hard).toBe(Number(expected));
        }
    }),
    { seed: 228, numRuns: 100 },
  );
});

test("overlapping required pins are kept and reported as a visual defect", async () => {
  const map = pinned([
    [100, 100],
    [110, 100],
  ]);
  const resolved = await layout(map, dagreEngine);
  const report = check(map, resolved);
  expect(report.constraints.every((c) => c.holds !== false)).toBe(true);
  expect(report.overlaps.map((o) => o.pair)).toEqual([["a", "b"]]);
  expect(report.hard).toBe(1);
  expect(describeDefects(report)).toEqual([
    expect.stringMatching(/^boxes overlap: a and b/),
  ]);
});

test("a map without arrows and with apart boxes has no overlap", async () => {
  const map = pinned([
    [100, 100],
    [400, 100],
  ]);
  const report = check(map, await layout(map, dagreEngine));
  expect(report.overlaps).toEqual([]);
  expect(report.hard).toBe(0);
});
