import { expect, test } from "vitest";
import {
  deferredToPlacement,
  drawingDeferred,
  refinementDeferred,
} from "../../../src/layout/drawing-constraints.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { placeComposed } from "../../../src/layout/place-composed-hints.js";
import { sketchSafety } from "../../../src/layout/sketch-safety.js";
import { placementHints, repairFixture } from "./repair-fixture.js";

test("composed placement saves required pins, ranks and relations for placeRelations", async () => {
  const { source, engine, routes } = repairFixture();
  source.layout!.hints.push(...placementHints);
  const problem = buildProblem(source, measure.measure, false);
  expect(deferredToPlacement).toEqual([
    "pin",
    "sameRank",
    "relation",
    "align",
    "between",
    "equalSpacing",
  ]);
  const drawings = routes(engine);
  const placed = await placeComposed(
    async (_, stage) => {
      const hints = stage.constraints.filter((c) => c.origin === "stated");
      expect(hints.map((c) => [c.kind, c.strength])).toEqual(
        Array(4).fill(["pin", "preferred"]),
      );
      expect(
        inspectRoutes(drawings, engine, stage.constraints)(engine),
      ).toEqual([]);
      return {
        kind: "placed",
        result: engine,
        routes: drawings,
        unsupported: [],
      };
    },
    source,
    problem,
    { name: "engine", capabilities: {}, place: async () => engine },
    measure,
  );
  expect(placed.kind).toBe("placed");
  const inspect = inspectRoutes(drawings, engine);
  expect(inspect(engine)).toEqual(["node:s"]);
  if (placed.kind === "placed") expect(inspect(placed.result)).toEqual([]);
});

test("the inspector cannot defer a side with the placement hints", () => {
  const { engine, routes } = repairFixture("side");
  expect(inspectRoutes(routes(engine), engine, [])(engine)).toEqual(["ac"]);
});

test.each(["sketch", "joint", "inspector"])(
  "%s leaves required free arrows to placement",
  (stage) => {
    const { source, repair, routes } = repairFixture();
    source.layout!.hints.push({
      kind: "free",
      edge: "ac",
      strength: "required",
    });
    const drawings = routes(repair);
    const next = structuredClone(repair);
    const raw = drawings.draw(next).raw;
    expect(drawingDeferred).toEqual(["free"]);
    expect(raw.constraints.at(-1)?.verdict).toMatchObject({
      kind: "free",
      holds: null,
    });
    if (stage === "sketch")
      expect(sketchSafety(drawings)(repair, next)).toBe(true);
    if (stage === "joint")
      expect(
        safeJointSketch(
          source,
          drawings.draw(repair).raw.map,
          raw.map,
          measure,
          drawings.refinement,
        ),
      ).toBe(true);
    if (stage === "inspector")
      expect(inspectRoutes(drawings, repair)(next)).toEqual([]);
  },
);

test.each(["sketch", "inspector"])(
  "%s checks required geometry on the raw drawing and defers it on refinement",
  (stage) => {
    const { engine, repair, routes } = repairFixture();
    const drawings = routes(engine);
    const proposal = drawings.draw(repair);
    expect(refinementDeferred).toEqual([
      ...drawingDeferred,
      ...deferredToPlacement,
      "side",
      "lanes",
    ]);
    // Refinement only moves annotations. Inject a broken pin verdict into
    // just this pass to distinguish the two policies on identical geometry.
    proposal.refined().constraints = drawings.draw(engine).raw.constraints;
    if (stage === "sketch") {
      const safe = sketchSafety(drawings);
      expect(safe(engine, engine)).toBe(false);
      expect(safe(engine, repair)).toBe(true);
    } else {
      const inspect = inspectRoutes(drawings, engine);
      expect(inspect(engine)).toEqual(["node:s"]);
      expect(inspect(repair)).toEqual([]);
    }
  },
);
