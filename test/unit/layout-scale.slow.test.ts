import { sizeWarning } from "../../src/dsl/cli/map-size.js";
import { describe, expect, test } from "vitest";
import {
  runScaleCase,
  scaleCases,
  scaleMap,
} from "../../scripts/layout-scale.mjs";

test("the measurement matrix represents every requested combination", () => {
  const cases = scaleCases();
  expect(cases).toHaveLength(120);
  expect(new Set(cases.map((row) => JSON.stringify(row))).size).toBe(120);
  for (const input of cases) {
    const map = scaleMap(input);
    expect(Object.keys(map.nodes)).toHaveLength(input.count);
    expect(Object.keys(map.edges).length).toBeLessThanOrEqual(2000);
    expect(map.layout?.hints.length ?? 0).toBe(input.pins ? input.count : 0);
  }
});

describe.each(["dagre", "elk"])("layout measurement with %s", (engine) => {
  test.each([
    { count: 15, shape: "tree", widthEm: null, pins: false },
    { count: 30, shape: "returns", widthEm: 39, pins: false },
    { count: 60, shape: "tree", widthEm: null, pins: true },
    { count: 15, shape: "dense", widthEm: null, pins: true },
  ])(
    "records defects and segments for $shape with $count boxes",
    async (input) => {
      const row = await runScaleCase({ ...input, engine });
      expect(row.status).toBe("drawn");
      expect(
        Object.values<number>(row.classes).reduce((a, b) => a + b, 0),
      ).toBe(row.hard);
      expect(row.classes.required).toBe(0);
      expect(Number.isInteger(row.slanted)).toBe(true);
    },
    65_000,
  );
  test("reports the typed narrow pin refusal without a hard-count zero", async () => {
    const result = await runScaleCase({
      engine,
      count: 15,
      shape: "returns",
      widthEm: 39,
      pins: true,
    });
    expect(result.status).toBe("same-rank-routing");
    expect(result).not.toHaveProperty("hard");
  });
});

describe.each(["dagre", "elk"])("tested map sizes with %s", (engine) => {
  for (const [shape, widthEm] of [
    ["tree", null],
    ["returns", null],
    ["returns", 39],
  ] as const) {
    test.each([15, 30, 60])(
      `${shape} at ${widthEm ?? "natural"} width draws %i boxes without defects or size warnings`,
      async (count) => {
        const input = { count, engine, shape, widthEm, pins: false };
        const row = await runScaleCase(input);
        expect(row).toMatchObject({ status: "drawn", hard: 0 });
        expect(sizeWarning(scaleMap(input))).toBeUndefined();
      },
      65_000,
    );
  }
});
