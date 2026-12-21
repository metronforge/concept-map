import { expect, test } from "vitest";
import { occupiedNodeExtents } from "@src/layout/occupied-extent.js";
import { viewportBounds } from "@src/layout/viewport-bounds.js";
import type { LayoutBox, LayoutGraph } from "@src/layout/types.js";

const graph: LayoutGraph = { nodes: [], lanes: [], edges: [] };
const rect: LayoutBox = [-10, 3, 40, 20];

function bounds(
  kind: "node" | "lane" | "frame",
  padding: number,
  text?: LayoutBox,
) {
  const nodes: Record<string, LayoutBox> = kind === "node" ? { n: rect } : {};
  const lanes: Record<string, LayoutBox> = kind === "lane" ? { l: rect } : {};
  const frames: Record<string, LayoutBox> = kind === "frame" ? { f: rect } : {};
  const extents = occupiedNodeExtents(
    { scenarios: [], callouts: {} },
    10.5,
    nodes,
    () =>
      text
        ? [
            {
              box: text,
              fontSize: 10.5,
              measurement: "measured",
              uncertainty: 0,
            },
          ]
        : [],
  );
  return viewportBounds(
    graph,
    { nodes, lanes, edges: {} },
    frames,
    {},
    extents,
    padding,
  );
}

// A frame or lane uses a one-unit stroke. A highlighted node reaches 2.6.
// Exercise all four painted edges with a negative origin and no spare space.
test.each(["node", "lane", "frame"] as const)(
  "reserves the outside half of a %s stroke only once",
  (kind) => {
    const half = kind === "node" ? 1.3 : 0.5;
    for (const padding of [0, 0.25, half, 16]) {
      const [x, y, width, height] = bounds(kind, padding);
      const inset = Math.max(padding, half);
      expect(x - padding).toBeCloseTo(-10 - inset, 10);
      expect(y - padding).toBeCloseTo(3 - inset, 10);
      expect(x + width + padding).toBeCloseTo(30 + inset, 10);
      expect(y + height + padding).toBeCloseTo(23 + inset, 10);
    }
  },
);

// A wide label and a tall box can set different sides of the viewport.
test("keeps the outline on the box when node text overflows", () => {
  const [x, y, width, height] = bounds("node", 0, [-20, 10, 70, 10]);
  expect([x, width]).toEqual([-20, 70]);
  expect(y).toBeCloseTo(1.7, 10);
  expect(height).toBeCloseTo(22.6, 10);
  expect(rect).toEqual([-10, 3, 40, 20]);
});
