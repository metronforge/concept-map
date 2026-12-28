import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { renderFigure } from "../../src/render/figure.js";
import { renderSvg } from "../../src/render/svg.js";
import { resolvedMaps } from "./fixtures/maps.js";
import type { ResolvedMap } from "../../src/schema.js";

test("omitting legend preserves map, SVG and figure bytes, enabling it preserves the SVG", async () => {
  const hash = createHash("sha256");
  function record(map: ResolvedMap) {
    hash
      .update(JSON.stringify(map))
      .update(renderSvg(map))
      .update(renderFigure(map));
    expect(renderSvg({ ...map, legend: true })).toBe(renderSvg(map));
  }
  for (const { map } of resolvedMaps()) record(map);
  const sources = globSync("examples/*/map.json")
    .sort()
    .map((file) => JSON.parse(readFileSync(file, "utf8")));
  for (const source of sources) {
    delete source.legend;
    record(await layout(source, dagreEngine));
  }
  // All book and example maps on main at 5828335.
  expect(hash.digest("hex")).toBe(
    "77d4c8d0d9dbd92bbe34f52b52c0f78bcf99f4454f5e8285f008c6f5fd293131",
  );
  const agent = sources.find((s) => s.id === "agent");
  const enabled = await layout({ ...agent, legend: true }, dagreEngine);
  expect(enabled.legend).toBe(true);
  expect(renderFigure(enabled)).toContain('<ul class="legend"');
});
