import { expect, test, vi } from "vitest";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import {
  alignedDrawings,
  routeDrawings,
} from "../../../src/layout/route-drawings.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import type { LabelStyle } from "../../../src/layout/types.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

// The route's midpoint is (120, 138). The reserved label clears the number,
// but at 20 em the taller text reaches it before refinement moves the baseline.
function narrowRoute(engineLabelX = 180) {
  const { source, graph, original } = routingFixture([]);
  source.edges.ab.label = "X";
  graph.edges[0].label = { text: "X", width: 12, height: 12 };
  original.edges.ab.label = [engineLabelX, 160];
  const candidate = structuredClone(original);
  candidate.edges.ab.label = [110, 160];
  const measure = vi.fn((_text: string, { fontSize }: LabelStyle) => ({
    width: fontSize,
    height: fontSize,
  }));
  const routes = routeDrawings(source, graph, original, fontTableMeasurer, {
    widthEm: 20,
    measurer: { name: "square", measure },
  });
  return {
    original,
    candidate,
    routes: alignedDrawings(routes),
    measure,
    initial: routes,
  };
}

test("a narrow reroute can place a step clear of the displayed label before refinement", () => {
  const { original, candidate, routes, measure } = narrowRoute();
  const saved = structuredClone(candidate);
  const inspect = inspectRoutes(routes, original);
  expect(inspect(candidate)).toEqual([]);
  expect(inspect(candidate)).toEqual([]);
  const reserved = routes.resolve(candidate);
  const { raw } = routes.draw(candidate);
  expect(raw.map.edges.ab.badge).not.toEqual(reserved.edges.ab.badge);
  expect(raw.map.edges.ab.label).toEqual(reserved.edges.ab.label);
  expect(raw.map.edges.ab.path).toEqual(reserved.edges.ab.path);
  expect(raw.pairs.some(({ contact }) => contact.b === "step:ab")).toBe(false);
  expect(candidate).toEqual(saved);
  expect(measure).toHaveBeenCalledTimes(2);
});

test("narrow alignment reuses the measured ink for both references and the retry", () => {
  const { original, candidate, initial, routes, measure } = narrowRoute(110);
  const winner = structuredClone(candidate);
  for (const result of [original, winner, candidate]) {
    initial.draw(result);
    expect(routes.draw(result).raw.map.edges.ab.badge).not.toEqual(
      routes.resolve(result).edges.ab.badge,
    );
  }
  expect(inspectRoutes(routes, winner)(candidate)).toEqual([]);
  expect(measure).toHaveBeenCalledTimes(3);
});

test("moving a number for narrow text cannot excuse a route through a box", () => {
  const { original, candidate, routes } = narrowRoute();
  candidate.nodes.c = [165, 120, 60, 36];
  expect(inspectRoutes(routes, original)(candidate)).toEqual(["ab"]);
});
