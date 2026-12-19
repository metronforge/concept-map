import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import books from "../fixtures/book-maps.json" with { type: "json" };
import { acceptResolvedMap } from "../../src/schema/accept";
import { layout } from "../../src/layout/layout";
import { dagreEngine } from "../../src/layout/dagre";

for (const { id, map } of books)
  test(`accepts book map ${id} as drawn`, () => {
    const drawing = acceptResolvedMap(map);
    if (id === "2-1") expect(drawing.edges.timeout_outer.to).toBe("outer");
    expect(drawing.id).toBe(map.id);
  });

for (const file of globSync("examples/**/map.json", {
  exclude: ["**/node_modules/**"],
}))
  test(`accepts the drawing for ${file}`, async () => {
    const map = JSON.parse(readFileSync(file, "utf8"));
    const drawing = map.viewBox ? map : await layout(map, dagreEngine);
    expect(acceptResolvedMap(drawing).id).toBe(drawing.id);
  });
