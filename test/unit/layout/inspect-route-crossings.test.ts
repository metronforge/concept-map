import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import {
  inspectorPolicy,
  inspectRoutes,
} from "../../../src/layout/inspect-routes.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { placeFree } from "../../../src/layout/place-free.js";
import { routeSides } from "../../../src/layout/route-sides.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import { screenDrawing } from "../../../src/layout/screen-drawing.js";
import { routeRelations } from "../../../src/layout/stated-fallback.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { repairFixture } from "./repair-fixture.js";

// Cross ac twice without touching any box or moving either endpoint.
function reroute(target: LayoutResult, y = 70) {
  const result = structuredClone(target);
  result.edges.bd.points = [
    [330, 36],
    [330, y],
    [0, y],
    [0, 160],
    [330, 160],
    [330, 200],
  ];
  return result;
}

// Return below c and d so the same pair of arrows crosses just once.
function singleCrossing(target: LayoutResult) {
  const result = structuredClone(target);
  result.edges.bd.points = [
    [330, 36],
    [330, 70],
    [-20, 70],
    [-20, 260],
    [330, 260],
    [330, 236],
  ];
  return result;
}

test.each(["incumbent", "engine"])(
  "a reroute that adds a crossing against only the %s is rejected",
  (reference) => {
    const { source, target, routes } = repairFixture();
    const once = singleCrossing(target);
    const engine = reference === "engine" ? once : reroute(target);
    const incumbent = reference === "incumbent" ? once : reroute(target);
    const candidate = reroute(target, 80);
    const drawings = routes(engine);
    const { draw } = drawings;
    expect(draw(once).raw.crossings).toBe(1);
    const decision = screenDrawing(
      draw(candidate).raw,
      [draw(incumbent).raw, draw(engine).raw],
      inspectorPolicy(source),
    );
    expect(decision.reasons).toEqual([
      { rule: "crossings", ids: ["crossings"] },
    ]);
    expect(decision.conflicts).toEqual([]);
    const inspect = inspectRoutes(drawings, incumbent);
    expect(chooseRoute(candidate, () => target, inspect).result).toBe(target);
  },
);

test("a reroute with as many crossings as both references passes", () => {
  const { target, routes } = repairFixture();
  const drawings = routes(reroute(target));
  const inspect = inspectRoutes(drawings, reroute(target, 75));
  const candidate = reroute(target, 80);
  expect(drawings.draw(candidate).raw.crossings).toBe(2);
  expect(drawings.draw(candidate).refined().crossings).toBe(2);
  expect(chooseRoute(candidate, () => target, inspect).result).toBe(candidate);
});

test("a crossing rejection keeps conflicts from other rules", () => {
  const { target, routes, invalid } = repairFixture();
  expect(inspectRoutes(routes(target), target)(reroute(invalid))).toEqual([
    "node:s",
  ]);
});

function freeRouting(strength: "preferred" | "required") {
  const { source, target } = repairFixture();
  source.layout = { hints: [{ kind: "free", edge: "ac", strength }] };
  const problem = buildProblem(source, fontTableMeasurer.measure, false);
  const result = placeFree(
    source,
    problem,
    {
      name: "two arrows",
      capabilities: { direction: "preferred" },
      async place({ edges }) {
        if (edges.some((edge) => edge.id === "ac")) return target;
        const omitted = reroute(target);
        delete omitted.edges.ac;
        return omitted;
      },
    },
    fontTableMeasurer,
  );
  return { result, target };
}

test("free routing falls back without blaming an arrow for extra crossings", async () => {
  const { result, target } = freeRouting("preferred");
  await expect(result).resolves.toMatchObject({
    kind: "placed",
    result: target,
    dropped: [{ edge: "ac", reason: "unsupported", conflicts: [] }],
  });
});

test("required free routing reports extra crossings without naming an arrow", async () => {
  await expect(freeRouting("required").result).rejects.toMatchObject({
    name: "ResultRejectedError",
    constraint: "free",
    message: expect.stringMatching(/free routing would add crossings$/),
  });
});

function statedRouting() {
  const { target, routes } = repairFixture();
  const inspect = inspectRoutes(routes(target), target);
  const input = {
    boxes: target.nodes,
    direction: "down" as const,
    lanes: [],
    pins: [],
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
  return { input, target, inspect };
}

test("a stretched route that adds crossings cannot keep a preferred alignment", () => {
  const { input, target, inspect } = statedRouting();
  let attempts = 0;
  const chosen = routeRelations(
    input,
    [
      {
        kind: "sameRank",
        nodes: ["a", "b"],
        strength: "preferred",
        origin: "stated",
        path: "layout.hints[0]",
      },
    ],
    () =>
      chooseRoute(null, () => (attempts++ ? target : reroute(target)), inspect),
  );
  expect(chosen.result).toBe(target);
  expect(chosen.unsupported).toMatchObject([{ conflicts: [] }]);
});

test("a side search keeps looking when its first reroute adds crossings", () => {
  const { input, target, inspect } = statedRouting();
  const boxes = structuredClone(target.nodes);
  boxes.s[0] = 300;
  let attempts = 0;
  const result = routeSides(
    { ...input, boxes },
    [],
    () =>
      chooseRoute(null, () => (attempts++ ? target : reroute(target)), inspect),
    { boxes, conflicts: ["bd"] },
    () => ["b", "d"],
  );
  expect(result).toBe(target);
  expect(attempts).toBe(2);
});
