import { afterEach, expect, test, vi } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import { chooseSketch } from "../../../src/layout/sketch-route.js";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import { safeSketch, sketchSafety } from "../../../src/layout/sketch-safety.js";
import { shortenArrows } from "../../../src/layout/sketch-shortcuts.js";
import { shortenSketchRoutes } from "../../../src/layout/sketch-returns.js";
import { bendCount } from "../../../src/layout/sketch-bends.js";
import { measureSketch } from "../../../src/layout/sketch-measures.js";
import { validateDrawing } from "../../../src/layout/resolve-source.js";
import { ResultRejectedError } from "../../../src/layout/errors.js";
import * as channel from "../../../src/layout/route/channel-layout.js";
import * as placement from "../../../src/layout/sketch-placement-routes.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { repairFixture } from "./repair-fixture.js";

afterEach(() => vi.restoreAllMocks());

const decisions = ["placement", "detour", "return", "inspector"].flatMap(
  (decision) => (["pin", "side"] as const).map((kind) => ({ decision, kind })),
);

// Supply proposals only. Keep both references, both measurement passes and
// the real constraint, safety and ranking rules in every decision.
function trial({ decision, kind }: (typeof decisions)[number]) {
  const f = repairFixture(kind);
  const { problem, graph } = f;
  const choose = (before: LayoutResult, option: LayoutResult) => {
    const routes = f.routes(before);
    if (decision === "inspector") {
      const inspect = inspectRoutes(routes, before);
      return chooseRoute(option, () => before, inspect).result;
    }
    if (decision === "return")
      return shortenSketchRoutes(
        problem,
        graph,
        before,
        before,
        [option],
        bendCount,
        sketchSafety(routes),
      );
    vi.spyOn(placement, "placementRoutes").mockReturnValue(
      decision === "placement" ? [option] : [],
    );
    vi.spyOn(channel, "routeLayout").mockReturnValue(
      decision === "detour" ? option : null,
    );
    return chooseSketch(routes, problem);
  };
  const draw = (result: LayoutResult) => f.routes(result).draw(result).raw.map;
  return { ...f, choose, draw };
}

test.each(decisions)(
  "$decision accepts a safe $kind repair even with more bends",
  (decision) => {
    const { engine, repair, choose } = trial(decision);
    expect(bendCount(repair)).toBeGreaterThan(bendCount(engine));
    expect(choose(engine, repair)).toBe(repair);
  },
);

test.each(decisions)(
  "$decision keeps the broken drawing when the $kind repair hits a new box",
  (decision) => {
    const { engine, unsafe, choose, source, draw } = trial(decision);
    const kept = choose(engine, unsafe);
    expect(kept).toBe(engine);
    expect(() => validateDrawing(source, draw(kept), "engine")).toThrow(
      ResultRejectedError,
    );
  },
);

test.each(decisions)(
  "$decision rejects a broken $kind despite gains on every measure",
  (decision) => {
    const { crossed, invalid, choose } = trial(decision);
    expect(choose(crossed, invalid)).toBe(crossed);
  },
);

test.each(["pin", "side"] as const)(
  "the sketch and joint screens require a safe, complete %s repair",
  (kind) => {
    const { source, graph, routes, engine, repair, unsafe, invalid, crossed } =
      repairFixture(kind);
    const draw = (r: LayoutResult) => routes(r).draw(r).raw.map;
    const refinement = { measurer: measure, widthEm: 39 };
    for (const [base, option, expected] of [
      [engine, repair, true],
      [engine, unsafe, false],
      [crossed, invalid, false],
    ] as const) {
      expect(safeSketch(source, graph, base, option, measure, refinement)).toBe(
        expected,
      );
      expect(
        safeJointSketch(source, draw(base), draw(option), measure, refinement),
      ).toBe(expected);
    }
    const before = measureSketch(source, draw(crossed), measure, 39);
    const after = measureSketch(source, draw(invalid), measure, 39);
    for (const key of [
      "rawHard",
      "refinedHard",
      "rawCrossings",
      "refinedCrossings",
      "pinDistance",
      "bends",
    ] as const)
      expect(after[key], key).toBeLessThan(before[key]);
    for (const key of ["rank", "withinRank"] as const)
      expect(after[key], key).toBeGreaterThan(before[key]);
  },
);

test("a second safe repair still wins on fewer bends", () => {
  const { engine, repair, routes, problem } = repairFixture();
  const better = structuredClone(repair);
  better.edges.ac.points = [
    [60, 18],
    [80, 18],
    [80, 218],
    [60, 218],
  ];
  vi.spyOn(placement, "placementRoutes").mockReturnValue([repair, better]);
  expect(bendCount(engine)).toBeLessThan(bendCount(better));
  expect(bendCount(better)).toBeLessThan(bendCount(repair));
  expect(chooseSketch(routes(engine), problem)).toBe(better);
});

test("shortening a screened route cannot trade its required pin for fewer bends", () => {
  const { crossed, invalid, graph, routes } = repairFixture();
  const attempt = vi.spyOn(channel, "routeLayout").mockReturnValue(invalid);
  expect(
    shortenArrows(
      graph,
      crossed,
      bendCount(crossed),
      bendCount,
      sketchSafety(routes(crossed)),
    ),
  ).toBe(crossed);
  expect(attempt).toHaveBeenCalled();
});

test("repairing one of two broken requirements is insufficient", () => {
  const { source, engine, repair, routes } = repairFixture();
  source.layout!.hints.push({
    kind: "side",
    edge: "ac",
    end: "from",
    side: "right",
    strength: "required",
  });
  vi.spyOn(placement, "placementRoutes").mockReturnValue([repair]);
  vi.spyOn(channel, "routeLayout").mockReturnValue(null);
  const problem = buildProblem(source, measure.measure, false);
  const drawings = routes(engine);
  expect(inspectRoutes(drawings, engine)(repair)).toEqual(["ac"]);
  expect(chooseSketch(drawings, problem)).toBe(engine);
});

test("a pin repair can lose both within-rank order and pin proximity", () => {
  const { source, invalid, target, routes, problem } = repairFixture();
  const { a, b, c, d } = target.nodes;
  Object.assign(target.nodes, { a: b, b: a, c: d, d: c });
  const { ac, bd } = target.edges;
  target.edges = { ac: bd, bd: ac };
  const drawings = routes(invalid);
  const score = (r: LayoutResult) =>
    measureSketch(source, drawings.draw(r).raw.map, measure);
  const before = score(invalid),
    after = score(target);
  expect(after.withinRank).toBeLessThan(before.withinRank);
  expect(after.pinDistance).toBeGreaterThan(before.pinDistance);
  vi.spyOn(placement, "placementRoutes").mockReturnValue([target]);
  expect(chooseSketch(drawings, problem)).toBe(target);
});
