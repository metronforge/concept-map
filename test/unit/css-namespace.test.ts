import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { renderFigure, renderSvg } from "../../src/index";
import { resolvedMaps } from "./fixtures/maps";

const artifacts = [
  { id: "shipped CSS", text: readFileSync("css/concept-map.css", "utf8") },
  ...resolvedMaps().flatMap(({ id, map }) => [
    { id: `${id} figure`, text: renderFigure(map) },
    { id: `${id} SVG`, text: renderSvg(map) },
  ]),
];

test.each(artifacts)(
  "$id keeps CSS properties in the library namespace",
  ({ text }) => {
    const names = [
      ...text.matchAll(
        /(--[A-Za-z_][A-Za-z0-9_-]*)\s*:|var\(\s*(--[A-Za-z_][A-Za-z0-9_-]*)/g,
      ),
    ].map((match) => match[1] ?? match[2]);
    expect(names.length).toBeGreaterThan(0);
    expect(
      [...new Set(names)].filter((name) => !name.startsWith("--cmap-")),
    ).toEqual([]);
  },
);
