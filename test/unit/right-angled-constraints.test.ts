import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { dagreEngine } from "../../src/layout/dagre.js";
import { check, fontTableMeasurer, layout } from "../../src/layout/index.js";
import { rightAngledDrawing } from "../../src/layout/route/right-angled.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { layoutWork } from "../../src/layout/work.js";
import { SourceMapSchema } from "../../src/schema.js";

function example(id: string) {
  return SourceMapSchema.parse(
    JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8")),
  );
}

test.each(["same-rank", "free", "sketch", "relations"])(
  "preserves the placement and stated constraints of %s",
  async (id) => {
    const source = example(id);
    const ordinary = await layout(source, dagreEngine);
    const input = SourceMapSchema.parse({
      ...source,
      layout: { ...source.layout, routing: "right-angled" },
    });
    const routed = await layout(input, dagreEngine);
    expect(routed.nodes).toEqual(ordinary.nodes);
    for (const edge of Object.values(routed.edges)) {
      const [points] = polylines(edge.path);
      expect(
        points
          .slice(1)
          .every(([x, y], i) => x === points[i][0] || y === points[i][1]),
      ).toBe(true);
    }
    const report = check(input, routed);
    expect(report.hard).toBe(0);
    expect(report.constraints).toEqual(check(source, ordinary).constraints);
    if (id !== "relations") expect(routed.edges).not.toEqual(ordinary.edges);
  },
);

test("an exhausted optional routing budget keeps the original drawing and cancellation propagates", async () => {
  const source = example("free");
  const ordinary = await layout(source, dagreEngine);
  const work = layoutWork(undefined, 0);
  expect(
    await rightAngledDrawing(
      source,
      ordinary,
      "dagre",
      fontTableMeasurer,
      work,
    ),
  ).toBe(ordinary);
  await expect(
    rightAngledDrawing(
      source,
      ordinary,
      "dagre",
      fontTableMeasurer,
      layoutWork({ aborted: true }),
    ),
  ).rejects.toHaveProperty("name", "AbortError");
});
