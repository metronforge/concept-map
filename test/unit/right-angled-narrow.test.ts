import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { layoutWithEngine, panelLayout } from "../../src/element/layout.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { check, layout, layoutNarrow } from "../../src/layout/index.js";
import { orthogonal } from "../../src/layout/stages/orthogonal.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { SourceMapSchema, type ResolvedMap } from "../../src/schema.js";
import { viewport } from "../../src/schema/viewport.js";

function request(id: string) {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8")),
  );
  const input = SourceMapSchema.parse({
    ...source,
    layout: { ...source.layout, routing: "right-angled" },
  });
  return { source, input };
}

function slanted(drawing: ResolvedMap) {
  return Object.values(drawing.edges).filter(
    ({ path }) => !polylines(path, true).every((line) => orthogonal(line)),
  ).length;
}

test("uses channels at the display size of a width proposal", async () => {
  const { source, input } = request("agent");
  const widthEm = 39;
  const before = await layout(source, dagreEngine, { widthEm });
  const after = await layout(input, dagreEngine, { widthEm });
  expect(slanted(before)).toBeGreaterThan(0);
  expect(slanted(after)).toBe(0);
  expect(after.nodes).toEqual(before.nodes);
  const textSize = Math.max(10.5, viewport(after.viewBox)[2] / widthEm);
  expect(check(input, after, { textSize }).hard).toBeLessThanOrEqual(
    check(source, before, { textSize }).hard,
  );
});

test("the element's built-in narrow callback returns a routed converged drawing", async () => {
  const { source, input } = request("agent");
  const widthEm = 22.5;
  const before = (await layoutNarrow(source, dagreEngine, widthEm))!;
  const after = (await layoutWithEngine(input, "dagre", widthEm))!;
  expect(slanted(before)).toBeGreaterThan(0);
  expect(slanted(after)).toBe(0);
  expect(after.nodes).toEqual(before.nodes);
  const textSize = viewport(after.viewBox)[2] / widthEm;
  expect(textSize).toBeGreaterThan(10.5);
  expect(check(input, after, { textSize }).hard).toBeLessThanOrEqual(
    check(source, before, { textSize }).hard,
  );
});

test("the panel retry retains the routing request and the author’s labels", async () => {
  const { input } = request("gcd");
  const wide = await layout(input, dagreEngine);
  const panel = (await panelLayout(input, "dagre", 22.5, wide))!;
  expect(panel).toBeDefined();
  expect(slanted(panel)).toBe(0);
  expect(panel.layout?.routing).toBe("right-angled");
  for (const [id, edge] of Object.entries(panel.edges))
    expect(edge.label?.text).toBe(wide.edges[id].label?.text);
});
