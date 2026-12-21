import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renderFigure, renderSvg } from "../../src/index.js";
import type { ResolvedMap } from "../../src/schema.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { layout } from "../../src/layout/layout.js";
import { jumpPaths } from "../../src/render/jumps.js";
import { parsePath } from "../../src/schema/path-syntax.js";
import { crossing } from "./fixtures/crossing.js";
import { resolvedMaps } from "./fixtures/maps.js";

function checkDefaults(map: ResolvedMap) {
  expect(renderSvg(map)).toBe(renderSvg(map, { lineJumps: true }));
  expect(renderFigure(map)).toBe(renderFigure(map, { lineJumps: true }));
}

const books = resolvedMaps();
for (const { id, map } of books) {
  test(`book map ${id} renders with jumps on by default`, () => {
    checkDefaults(map);
  });
}

const examples = globSync("examples/**/map.json", {
  exclude: ["**/node_modules/**"],
});
for (const file of examples) {
  test(`${file} renders with jumps on by default`, async () => {
    const input = JSON.parse(readFileSync(file, "utf8"));
    checkDefaults(input.viewBox ? input : await layout(input, dagreEngine));
  });
}

test("book map 0-1 gains an arc and every changed book path parses", () => {
  const changed = books.map(({ id, map }) => ({
    id,
    paths: Object.values(jumpPaths(map)),
  }));
  const first = changed.find(({ id }) => id === "0-1")!;
  expect(first.paths.length).toBeGreaterThan(0);
  for (const { id, paths } of changed) {
    for (const path of paths) {
      const commands = parsePath(path).map((s) => s.command);
      expect(commands, id).toContain("A");
    }
  }
});

const before = '<path d="M110 20 H150"';
const after = '<path d="M110 20 H126 A4 4 0 0 1 134 20 H150"';

test("turning off jumps changes only the crossing path data in the SVG", () => {
  const map = crossing();
  const options = { markerId: "crossing-arrow" };
  const svg = renderSvg(map, options);
  expect(svg).toContain(after);
  expect(svg).toContain('<path d="M130 0 V40"');
  const disabled = renderSvg(map, { ...options, lineJumps: false });
  expect(disabled).toBe(svg.replace(after, before));
});

test("the figure keeps the setting and embeds the original paths", () => {
  const map = crossing();
  const options = { id: "crossing" };
  const figure = renderFigure(map, options);
  expect(figure).toContain(after);
  expect(figure).toContain('data-map-line-jumps="on"');
  expect(figure).toContain('"path":"M110 20 H150"');
  const disabled = renderFigure(map, { ...options, lineJumps: false });
  expect(disabled).toBe(
    figure
      .replace('data-map-line-jumps="on"', 'data-map-line-jumps="off"')
      .replace(after, before),
  );
});
