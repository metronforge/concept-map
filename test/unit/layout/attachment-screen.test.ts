import { expect, test } from "vitest";
import { buildProblem, problemGraph } from "@src/layout/build-problem.js";
import { inspectRoutes, inspectorPolicy } from "@src/layout/inspect-routes.js";
import { safeJointSketch } from "@src/layout/joint-safety.js";
import { fontTableMeasurer as host } from "@src/layout/measure.js";
import { routeDrawings } from "@src/layout/route-drawings.js";
import { screenDrawing } from "@src/layout/screen-drawing.js";
import { sketchSafety } from "@src/layout/sketch-safety.js";
import type { LayoutResult } from "@src/layout/types.js";
import { source } from "./same-rank-fixture.js";

// Each horizontal path clears C. Its two visits reach y=94 and its
// callout reaches y=96. The ports stay on the sides of A and B.
function path(y: number): LayoutResult {
  return {
    nodes: { a: [10, 80, 50, 30], b: [210, 80, 50, 30], c: [100, 100, 70, 40] },
    edges: {
      ab: {
        points: [
          [60, y],
          [210, y],
        ],
      },
    },
    lanes: {},
  };
}

function drawings(engine: LayoutResult, visits = true) {
  const map = source();
  map.nodes.c = { label: "C", layer: "service" };
  map.edges.ab = { from: "a", to: "b" };
  map.callouts = { "1": ["c"] };
  const s = map.scenarios[0];
  s.display.nodeBadges = visits;
  s.steps[0].current = ["c"];
  s.steps[0].show.push("c");
  s.steps.push({ ...s.steps[0], id: "again" });
  const graph = problemGraph(buildProblem(map, host.measure, false));
  return routeDrawings(map, graph, engine, host);
}

const ids = [
  'contact["callout:1","line:ab"]',
  'contact["line:ab","node-step:0:again"]',
  'contact["line:ab","node-step:0:show"]',
];

test.each(["incumbent", "engine"])(
  "an arrow across a number, repeat and callout is new against only the %s",
  (reference) => {
    const clear = path(85),
      cut = path(98);
    const engine = reference === "engine" ? clear : cut;
    const before = reference === "engine" ? cut : clear;
    const routes = drawings(engine);
    const { draw, source } = routes;
    const after = path(98);
    const decision = screenDrawing(
      draw(after).raw,
      [draw(before).raw, draw(engine).raw],
      inspectorPolicy(source),
    );
    expect(decision.reasons).toEqual(
      expect.arrayContaining(ids.map((id) => ({ rule: "new", ids: [id] }))),
    );
    expect(inspectRoutes(routes, before)(after)).toEqual(["ab"]);
    expect(sketchSafety(routes)(before, after)).toBe(false);
    expect(
      safeJointSketch(
        source,
        draw(engine).raw.map,
        draw(after).raw.map,
        host,
        undefined,
        draw(before).raw.map,
      ),
    ).toBe(false);
  },
);

test.each([
  [true, 96, 99, "deeper"],
  [true, 96, 97, "total"],
  [false, 85, 98, "new"],
] as const)(
  "visit display %s, moving the route from %s to %s trips the %s rule",
  (visits, from, to, rule) => {
    const before = path(from),
      after = path(to);
    const routes = drawings(before, visits);
    const { draw, source } = routes;
    const decision = screenDrawing(
      draw(after).raw,
      [draw(before).raw],
      inspectorPolicy(source),
    );
    expect(decision.reasons.map((r) => r.rule)).toContain(rule);
    expect(inspectRoutes(routes, before)(after)).toEqual(["ab"]);
    const safe = sketchSafety(routes);
    expect(safe(before, after)).toBe(false);
    expect(safe(before, path(from))).toBe(true);
    expect(safe(before, path(85))).toBe(true);
  },
);
