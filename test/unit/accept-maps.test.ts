import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import books from "../fixtures/book-maps.json" with { type: "json" };
import { renderSvg, type ResolvedMap } from "../../src/index";
import { acceptResolvedMap } from "../../src/schema/accept";
import { frameText, laneGeometry } from "../../src/schema/heading-positions";
import { checkHeadings } from "../../src/layout/check-headings";
import { layout } from "../../src/layout/layout";
import { dagreEngine } from "../../src/layout/dagre";

function expectHeadings(map: ResolvedMap) {
  expect(checkHeadings(map, map)).toBeInstanceOf(Array);
  const svg = renderSvg(map);
  const group = (key: string) => svg.split(key)[1]?.split("</g>")[0];
  for (const [id, lane] of Object.entries(map.lanes)) {
    const [x, y] = laneGeometry(lane, map).text;
    expect(group(`data-lane="${id}"`)).toContain(`<text x="${x}" y="${y}">`);
  }
  for (const [id, frame] of Object.entries(map.frames)) {
    const [x, y] = frameText(frame.box);
    expect(group(`data-frame="${id}"`)).toContain(
      `<text x="${x}" y="${y}" text-anchor="end">`,
    );
  }
}

for (const { id, map } of books)
  test(`accepts book map ${id} as drawn`, () => {
    const drawing = acceptResolvedMap(map);
    if (id === "2-1") expect(drawing.edges.timeout_outer.to).toBe("outer");
    expect(drawing.id).toBe(map.id);
    expectHeadings(drawing);
  });

for (const file of globSync("examples/**/map.json", {
  exclude: ["**/node_modules/**"],
}))
  test(`accepts the drawing for ${file}`, async () => {
    const map = JSON.parse(readFileSync(file, "utf8"));
    const drawing = map.viewBox ? map : await layout(map, dagreEngine);
    const accepted = acceptResolvedMap(drawing);
    expect(accepted.id).toBe(drawing.id);
    expectHeadings(accepted);
  });
