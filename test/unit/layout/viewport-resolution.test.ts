import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema } from "../../../src/schema.js";
import { resolveGeometry } from "../../../src/layout/resolve.js";
import type { LayoutGraph, LayoutResult } from "../../../src/layout/types.js";
import { source } from "./same-rank-fixture.js";

function pinned(x: number, y: number) {
  return SourceMapSchema.parse({
    ...source(),
    layout: {
      hints: [{ kind: "pin", node: "a", at: [x, y], strength: "required" }],
    },
  });
}
const graph: LayoutGraph = {
  nodes: [
    { id: "a", width: 60, height: 40 },
    { id: "b", width: 60, height: 40 },
  ],
  edges: [],
  lanes: [],
};
const measure = () => ({ width: 10, height: 10 });

// Catch zero-origin clipping independently on each axis, and negative extents.
test.each([
  [10, 100],
  [100, 10],
  [-100, -100],
  [100, 100],
])("contains a required pin at (%i, %i) without moving it", (x, y) => {
  const result: LayoutResult = {
    nodes: { a: [x - 30, y - 20, 60, 40], b: [x + 100, y + 100, 60, 40] },
    edges: {},
    lanes: {},
  };
  const map = resolveGeometry(pinned(x, y), graph, result, measure);
  const [left, top, width, height] =
    map.viewBox.length === 2 ? [0, 0, ...map.viewBox] : map.viewBox;
  expect(map.nodes.a.box).toEqual(result.nodes.a);
  expect(map.nodes.b.box).toEqual(result.nodes.b);
  for (const [bx, by, bw, bh] of Object.values(result.nodes)) {
    expect(bx).toBeGreaterThanOrEqual(left);
    expect(by).toBeGreaterThanOrEqual(top);
    expect(bx + bw).toBeLessThanOrEqual(left + width);
    expect(by + bh).toBeLessThanOrEqual(top + height);
  }
});

test("keeps generated box extents and required centres inside the display viewport", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: 1, max: 400 }),
      fc.integer({ min: 1, max: 400 }),
      (x, y, w, h) => {
        const result: LayoutResult = {
          nodes: { a: [x - w / 2, y - h / 2, w, h], b: [x, y, 20, 20] },
          edges: {},
          lanes: {},
        };
        const map = resolveGeometry(pinned(x, y), graph, result, measure);
        const [left, top, width, height] =
          map.viewBox.length === 2 ? [0, 0, ...map.viewBox] : map.viewBox;
        const [bx, by, bw, bh] = map.nodes.a.box;
        expect([bx + bw / 2, by + bh / 2]).toEqual([x, y]);
        for (const [nx, ny, nw, nh] of Object.values(map.nodes).map(
          (node) => node.box,
        )) {
          expect(nx).toBeGreaterThanOrEqual(left);
          expect(ny).toBeGreaterThanOrEqual(top);
          expect(nx + nw).toBeLessThanOrEqual(left + width);
          expect(ny + nh).toBeLessThanOrEqual(top + height);
        }
      },
    ),
    { seed: 190, numRuns: 100 },
  );
});

test("retains legacy viewport and translation when no required pin exists", () => {
  const result: LayoutResult = {
    nodes: { a: [-30, -20, 60, 40], b: [100, 100, 60, 40] },
    edges: {},
    lanes: {},
  };
  const map = resolveGeometry(source(), graph, result, measure);
  expect(map.viewBox).toEqual([222, 192]);
  expect(map.nodes.a.box).toEqual([16, 16, 60, 40]);
  expect(map.nodes.b.box).toEqual([146, 136, 60, 40]);
});
