import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema";
import { nodeText } from "../../../src/schema/node-positions";
import { renderSvg } from "../../../src/render/svg";
import { positionedNodeText } from "../../../src/layout/stages/positioned-node-text";
import { boxesOf } from "../../../src/layout/occupied-extent";
import { placedNodeText } from "../../../src/layout/measured-node-text";
import { drawingFacts } from "../../../src/layout/drawing-facts";
import { fontTableMeasurer } from "../../../src/layout/measure";
import { atWidth } from "../../../src/layout/width";
import fixture from "../../fixtures/map.json" with { type: "json" };

test("the label baseline is 4.5 units below centre, or 9 at double size", () => {
  const map = ResolvedMapSchema.parse(fixture);
  const node = map.nodes.a;
  const centre = node.box[1] + node.box[3] / 2;
  expect(nodeText(map, node).main[1]).toBe(centre + 4.5);
  expect(nodeText(map, node, 25).main[1]).toBe(centre + 9);
  expect(renderSvg(map)).toContain(`<text x="20" y="${centre + 4.5}"`);
  const measured = positionedNodeText(
    map,
    { node: "a", scenario: null, kind: "label", text: "A" },
    10.5,
    () => ({ width: 8, height: 20, ascent: 0 }),
    2,
  );
  expect(measured.box[1]).toBe(centre + 9);
  expect(measured.fontSize).toBe(25);
});

test("placement and drawing facts use the same positioned label at 39 em", () => {
  const map = ResolvedMapSchema.parse({ ...fixture, viewBox: [780, 200] });
  const measured = atWidth(fontTableMeasurer, map, 39);
  const placed = placedNodeText(map, boxesOf(map), measured)("a")[0];
  const reported = drawingFacts(map, map, measured).text("a")[0];
  expect(reported.box).toEqual(placed.box);
  expect(placed.fontSize).toBeCloseTo((12.5 * 20) / 10.5);
});
