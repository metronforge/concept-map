import { expect, test } from "vitest";
import { check, layout } from "../../../src/layout/index.js";
import { parseMap } from "../../../src/layout/check.js";
import { dagreEngine } from "../../../src/layout/dagre.js";

type Fraction = readonly [number, number];

/** Box i (from the third on) sits at `at` between box i-1 and the first. */
const chain = (count: number, at: Fraction) => {
  const ids = Array.from({ length: count }, (_, i) => `n${i}`);
  return parseMap({
    format: 3,
    id: "chain",
    title: "Chain",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: Object.fromEntries(
      ids.map((id) => [id, { label: "Service", layer: "main" }]),
    ),
    edges: {},
    layout: {
      hints: ids.slice(2).map((node, i) => ({
        kind: "between",
        node,
        of: [ids[i + 1], ids[0]],
        at,
        axes: ["x"],
        strength: "required",
      })),
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ids }],
      },
    ],
  });
};

async function drawn(count: number, at: Fraction) {
  const map = chain(count, at);
  const result = await layout(map, dagreEngine, { strict: true });
  const left = Object.values(result.nodes).map(({ box }) => box![0]);
  const report = check(map, result);
  return {
    left,
    width: Math.max(...left) - Math.min(...left),
    holds: report.constraints.every(({ holds }) => holds),
  };
}

test("nested fractions do not stretch the drawing to reach the grid", async () => {
  const midpoints = await drawn(6, [1, 2]);
  const nested = await drawn(6, [31, 63]);
  expect(nested.holds).toBe(true);
  // 31/63 is almost a half, so the drawing is almost as wide.
  expect(nested.width).toBeLessThan(midpoints.width * 1.05);
  expect(nested.left.every((x) => Number.isInteger(x * 64))).toBe(true);
});

test("a fraction with an exact grid point nearby is still placed exactly", async () => {
  const { left } = await drawn(3, [31, 64]);
  const [first, second, middle] = left as [number, number, number];
  expect(64 * (middle - second)).toBe(31 * (first - second));
});
