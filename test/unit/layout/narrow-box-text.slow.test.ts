import { readFileSync, globSync } from "node:fs";
import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema";
import { measureLabel } from "../../../src/layout/measure.js";
import { layoutNarrow } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { nodeTextVariants } from "../../../src/layout/node-text-variants";
import { viewport } from "../../../src/schema/viewport";

test("converged examples contain every node label at its final CSS size", async () => {
  let resized = 0;
  for (const path of globSync("examples/*/map.json")) {
    const source = SourceMapSchema.parse(
      JSON.parse(readFileSync(path, "utf8")),
    );
    for (const panel of [false, true]) {
      if (panel)
        for (const edge of Object.values(source.edges)) delete edge.label;
      for (const width of [22, 31, 39, 46]) {
        const map = await layoutNarrow(source, dagreEngine, width);
        if (!map) continue;
        const base = Math.max(10.5, viewport(map.viewBox)[2] / width);
        if (base > 10.5) resized++;
        for (const [id, node] of Object.entries(map.nodes)) {
          for (const { text, kind } of nodeTextVariants(source, id)) {
            const tag = kind === "tag";
            const fontSize = (base * (tag ? 9.5 : 12.5)) / 10.5;
            const size = measureLabel(text, {
              fontSize,
              mono: tag || !!node.mono,
              letterSpacing: tag ? 0.05 * fontSize : 0,
            });
            const name = `${path} ${width} em panel=${panel} ${id}: ${text}`;
            // The SVG text anchor is ten drawing units from the left.
            expect(10 + size.width, name).toBeLessThanOrEqual(node.box[2]);
            expect(size.height, name).toBeLessThanOrEqual(node.box[3]);
          }
        }
      }
    }
  }
  expect(resized).toBeGreaterThan(0);
});
