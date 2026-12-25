import { expect, test } from "vitest";
import { SourceMapSchema } from "../../src/index.js";
import { attachOutlines } from "../../src/layout/attach-outline.js";
import type { LayoutPoint } from "../../src/layout/types.js";
import { shapesMap } from "./fixtures/shapes.js";

function approach(previous: LayoutPoint, port: LayoutPoint, kind = "circle") {
  const map = shapesMap();
  const source = SourceMapSchema.parse({
    ...map,
    edges: { a: { from: "box", to: kind } },
    scenarios: [
      {
        ...map.scenarios[0],
        steps: [{ ...map.scenarios[0].steps[0], edges: ["a"] }],
      },
    ],
  });
  delete source.nodes.box.kind;
  return attachOutlines(source, {
    nodes: { [kind]: [0, 0, 100, 100] },
    edges: { a: { points: [previous, port] } },
    lanes: {},
  }).edges.a.points;
}

test("a grazing vertical ray shifts just far enough along the top for 15 degrees", () => {
  const line = approach([1, -20], [1, 0]);
  const x = 50 - 50 * Math.cos(Math.PI / 12);
  expect(line).toHaveLength(3);
  expect(line[1][0]).toBeCloseTo(x, 5);
  expect(line[1][1]).toBe(0);
  expect(line[2][0]).toBe(line[1][0]);
  expect(line[2][1]).toBeCloseTo(50 - 50 * Math.sin(Math.PI / 12), 5);
});

test("a missed circle is reached from a shifted port on the same side", () => {
  const line = approach([18, -30], [10, 0]);
  expect(line).toHaveLength(3);
  const [, [x, y], [a, b]] = line;
  expect(x).toBeGreaterThan(10);
  expect(x).toBeLessThan(50);
  expect(y).toBe(0);
  expect(Math.hypot(a - 50, b - 50)).toBeCloseTo(50, 7);
  expect((a - x) / b).toBeCloseTo(-8 / 30, 7);
});

test("a ray parallel to the top cannot enter the circle even from the midpoint", () => {
  const p: LayoutPoint = [10, 0];
  const line = approach([-20, 0], p);
  expect(line[1]).toEqual(p);
  expect(line[2][0]).toBeCloseTo(50 - (40 * 50) / Math.hypot(40, 50));
  expect(line[2][1]).toBeCloseTo(50 - (50 * 50) / Math.hypot(40, 50));
});
