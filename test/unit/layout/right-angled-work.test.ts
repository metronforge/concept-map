import { expect, test, vi } from "vitest";
import input from "../../fixtures/narrow-right-angled-budget.json" with { type: "json" };
import { SourceMapSchema, type SourceMap } from "../../../src/schema.js";
import { viewport } from "../../../src/schema/viewport.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { layoutNarrow } from "../../../src/layout/index.js";
import { routesLater } from "../../../src/layout/route/repair-finished-routes.js";
import { deferRepair, narrowWidthEm } from "../../../src/layout/work.js";

const work = vi.hoisted(() => ({
  searches: [] as [before: unknown, after: unknown][],
  annotated: 0,
}));
vi.mock(import("../../../src/layout/route/right-angled.js"), async (load) => {
  const original = await load();
  return {
    rightAngledDrawing: async (...args) => {
      const drawing = await original.rightAngledDrawing(...args);
      work.searches.push([args[1].viewBox, drawing.viewBox]);
      return drawing;
    },
  };
});
vi.mock(
  import("../../../src/layout/route/right-angle-annotations.js"),
  async (load) => {
    const original = await load();
    return {
      ...original,
      publishRoutes: (...args) => {
        work.annotated++;
        return original.publishRoutes(...args);
      },
    };
  },
);

const fixture = SourceMapSchema.parse(input);

test("a narrow layout searches only its first and its last draw", async () => {
  expect(await layoutNarrow(fixture, dagreEngine, 39)).toBeDefined();
  expect(work.searches).toHaveLength(2);
  const [before, after] = work.searches[1] as Parameters<typeof viewport>[0][];
  expect(viewport(after)[2]).toBe(viewport(before)[2]);
  // Labels wait until the paths have room and add no crossing.
  expect(work.annotated).toBeLessThanOrEqual(2);
});

test("arrows that end at a frame are searched in every draw", () => {
  const options = { [narrowWidthEm]: 39, [deferRepair]: () => {} };
  const edge = { ...fixture.edges.e1, to: "group" };
  const framed: SourceMap = {
    ...fixture,
    frames: { group: { label: "Group", showWith: ["n1"] } },
    edges: { ...fixture.edges, e1: edge },
  };
  expect(routesLater(fixture, options)).toBe(true);
  expect(routesLater(framed, options)).toBe(false);
  expect(routesLater(fixture, { [deferRepair]: () => {} })).toBe(false);
});
