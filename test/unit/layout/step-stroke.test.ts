import { expect, test } from "vitest";
import { resolveGeometry } from "@src/layout/resolve.js";
import { stepBox } from "@src/layout/node-attachments.js";
import { placeBadge } from "@src/layout/stages/badge-placement.js";
import { placeNumbers } from "@src/layout/stages/number-placement.js";
import { drawing, source } from "./same-rank-fixture.js";

// A number that fits up to the centreline can still lose its outline.
test.each([
  [8.25, 50],
  [91.75, 50],
  [50, 8.25],
  [50, 91.75],
])(
  "a number near (%s, %s) keeps its entire stroke inside the viewport",
  (x, y) => {
    const at = placeBadge([x, y], [], [100, 100]);
    for (const coordinate of at) {
      expect(coordinate).toBeGreaterThanOrEqual(8.6);
      expect(coordinate).toBeLessThanOrEqual(91.4);
    }
  },
);

// The centres are more than two radii apart. Only the outlines overlap.
test.each([true, false])(
  "numbers clear a neighbour's stroke (fixed=%s)",
  (fixed) => {
    const map = drawing();
    map.edges.ab = {
      from: "a",
      to: "b",
      path: "M35 40V100H135V60",
      badge: [80, 100],
    };
    map.edges.ba = {
      from: "b",
      to: "a",
      path: "M145 60V120H25V40",
      badge: [96.25, 100],
    };
    map.scenarios[0].steps[0].edges = ["ab", "ba"];
    const result = placeNumbers(map, new Set(fixed ? ["step:ab"] : []));
    expect(result.edges.ab.badge).toEqual([80, 100]);
    const [x, y] = result.edges.ba.badge!;
    expect(Math.hypot(x - 80, y - 100)).toBeGreaterThanOrEqual(17.2);
  },
);

// The bend above both boxes puts the number at the top of the drawing.
test("the viewport includes the arrow number's stroke in its existing padding", () => {
  const map = source();
  map.edges.ab = { from: "a", to: "b" };
  const result = resolveGeometry(
    map,
    {
      nodes: ["a", "b"].map((id) => ({ id, width: 40, height: 30 })),
      edges: [{ id: "ab", from: "a", to: "b" }],
      lanes: [],
    },
    {
      nodes: { a: [0, 0, 40, 30], b: [100, 0, 40, 30] },
      edges: {
        ab: {
          points: [
            [20, 0],
            [20, -100],
            [120, -100],
            [120, 0],
          ],
        },
      },
      lanes: {},
    },
    () => ({ width: 10, height: 10 }),
  );
  expect(result.edges.ab.badge![1]).toBeCloseTo(24);
  expect(result.edges.ab.badge![1] - 8.6).toBeGreaterThanOrEqual(0);
});

// Less space than the half stroke cannot cover it.
test("a smaller padding still reserves the full painted step", () => {
  const [left, top, width, height] = stepBox([0, 0], 0.25);
  expect(left - 0.25).toBeCloseTo(-8.6);
  expect(top - 0.25).toBeCloseTo(-8.6);
  expect(width + 0.5).toBeCloseTo(17.2);
  expect(height + 0.5).toBeCloseTo(17.2);
});

test.each([true, false])(
  "numbers reserve the scaled circle and stroke (fixed=%s)",
  (fixed) => {
    const map = drawing();
    map.edges.ab = {
      from: "a",
      to: "b",
      path: "M35 40V100H135V60",
      badge: [80, 100],
    };
    map.edges.ba = {
      from: "b",
      to: "a",
      path: "M145 60V120H25V40",
      badge: [100, 100],
    };
    map.scenarios[0].steps[0].edges = ["ab", "ba"];
    const ids = new Set(fixed ? ["step:ab"] : []);
    const place = (size: number) =>
      placeNumbers(map, ids, undefined, undefined, size);
    expect(place(10.5)).toEqual(map);
    const result = place(21);
    expect(result.edges.ab.badge).toEqual([80, 100]);
    const [x, y] = result.edges.ba.badge!;
    expect(Math.hypot(x - 80, y - 100)).toBeGreaterThanOrEqual(33.2);
    expect(stepBox([0, 0], 0, 21)).toEqual([-16.6, -16.6, 33.2, 33.2]);
  },
);
