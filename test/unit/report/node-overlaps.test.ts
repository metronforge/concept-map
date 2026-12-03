import { expect, test } from "vitest";
import fc from "fast-check";
import { nodeOverlaps } from "../../../src/layout/stages/node-overlaps.js";
import { check, describeDefects, layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { SourceMapSchema } from "../../../src/schema";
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
