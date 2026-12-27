import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema.js";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";

const files = readdirSync("examples", { recursive: true })
  .map(String)
  .filter(
    (name) => name.endsWith("/map.json") && !name.includes("node_modules"),
  );

test("arc length and quarter points agree with native SVG on the examples and path grammar", async ({
  page,
}) => {
  const paths = new Set([
    "M0 0 l40 0 v50 H120 V0 z",
    "M0 0 C0 100 140 110 140 0 s80 -65 80 0",
    "m4 5 q50 -80 100 0 t100 0",
    "M12 20 a30 20 30 1 1 50 45 A42 30 45 0 0 105 110",
    "M0 0 C-10 -50 100 -55 100 0 S0 50 0 0",
    "M3 3 L3 3 A0 30 0 0 0 3 30 M90 9 L90 30",
  ]);
  for (const file of files) {
    const raw = JSON.parse(readFileSync("examples/" + file, "utf8"));
    const resolved = ResolvedMapSchema.safeParse(raw);
    const map = resolved.success
      ? resolved.data
      : await layout(SourceMapSchema.parse(raw), dagreEngine);
    for (const edge of Object.values(map.edges)) paths.add(edge.path);
  }
  await page.goto("/integration/");
  const deviations = await page.evaluate(
    async (paths) => {
      const { measurePath } = await import("/assets/integration.js");
      const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
      );
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.append(element);
      document.body.append(svg);
      return paths.flatMap((path) => {
        element.setAttribute("d", path);
        const native = element.getTotalLength();
        const pure = measurePath(path);
        const errors = [Math.abs(native - pure.length)];
        for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
          const actual = element.getPointAtLength(fraction * native);
          const [x, y] = pure.at(fraction);
          errors.push(Math.hypot(actual.x - x, actual.y - y));
        }
        return Math.max(...errors) > 0.5 ? [{ path, errors }] : [];
      });
    },
    [...paths],
  );
  expect(deviations).toEqual([]);
});
