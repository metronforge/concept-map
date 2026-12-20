import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renderFigure, renderSvg } from "../../src/index.js";
import type { ResolvedMap } from "../../src/schema.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { layout } from "../../src/layout/layout.js";
import { jumpPaths } from "../../src/render/jumps.js";
import { parsePath } from "../../src/schema/path-syntax.js";
import { resolvedFixture } from "./fixtures/map.js";
import { resolvedMaps } from "./fixtures/maps.js";

function checkDefaults(map: ResolvedMap) {
  expect(renderSvg(map, { lineJumps: false })).toBe(renderSvg(map));
  expect(renderFigure(map, { lineJumps: false })).toBe(renderFigure(map));
}

const books = resolvedMaps();
for (const { id, map } of books) {
  test(`book map ${id} renders identically with jumps off`, () => {
    checkDefaults(map);
  });
}

const examples = globSync("examples/**/map.json", {
  exclude: ["**/node_modules/**"],
});
for (const file of examples) {
  test(`${file} renders identically with jumps off`, async () => {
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

function crossing() {
  const map = resolvedFixture();
  map.edges.ab.path = "M110 20 H150";
  // The unchanged edge's legal id also names a property of Object.prototype.
  map.edges = {
    ...map.edges,
    constructor: { from: "a", to: "b", path: "M130 0 V40" },
  };
  return map;
}

const before = '<path d="M110 20 H150"';
const after = '<path d="M110 20 H126 A4 4 0 0 1 134 20 H150"';

test("only the crossing path data changes in the SVG", () => {
  const map = crossing();
  const options = { markerId: "crossing-arrow" };
  const svg = renderSvg(map, options);
  expect(svg).toContain(before);
  expect(svg).toContain('<path d="M130 0 V40"');
  const enabled = renderSvg(map, { ...options, lineJumps: true });
  expect(enabled).toBe(svg.replace(before, after));
});

test("the figure keeps the setting and embeds the original paths", () => {
  const map = crossing();
  const options = { id: "crossing" };
  const figure = renderFigure(map, options);
  expect(figure).toContain(before);
  const enabled = renderFigure(map, { ...options, lineJumps: true });
  const marked = figure.replace(
    " data-map-data>",
    " data-map-line-jumps data-map-data>",
  );
  expect(enabled).toBe(marked.replace(before, after));
});
