import { expect, test } from "vitest";
import { buildProblem, problemGraph } from "@src/layout/build-problem.js";
import { fontTableMeasurer as host } from "@src/layout/measure.js";
import { routeDrawings } from "@src/layout/route-drawings.js";
import { attachmentContacts } from "@src/layout/route-facts.js";
import { bendCount } from "@src/layout/sketch-bends.js";
import { chooseSketch } from "@src/layout/sketch-route.js";
import type { LayoutResult } from "@src/layout/types.js";
import { source } from "./same-rank-fixture.js";

// ST crosses the middle of D. AB misses C but clips its visit number.
// With aligned ports on AB, clearing the number would cost two more bends.
function detour(aligned: boolean) {
  const map = source();
  map.layout = undefined;
  for (const id of ["c", "s", "t", "d"])
    map.nodes[id] = { label: id, layer: "service" };
  map.edges = { ab: { from: "a", to: "b" }, st: { from: "s", to: "t" } };
  const scenario = map.scenarios[0];
  scenario.display.nodeBadges = true;
  const step = scenario.steps[0];
  step.current = ["c"];
  step.show = Object.keys(map.nodes);
  const problem = buildProblem(map, host.measure, false);
  const original: LayoutResult = {
    nodes: {
      a: [144, 20, 60, 36],
      b: [aligned ? 144 : 210, 220, 60, 36],
      c: [100, 100, 70, 40],
      s: [300, 20, 60, 36],
      t: [370, 220, 60, 36],
      d: [300, 100, 80, 40],
    },
    edges: {
      ab: {
        points: aligned
          ? [
              [174, 56],
              [174, 220],
            ]
          : [
              [174, 56],
              [174, 170],
              [240, 170],
              [240, 220],
            ],
      },
      st: {
        points: [
          [330, 56],
          [330, 170],
          [400, 170],
          [400, 220],
        ],
      },
    },
    lanes: {},
  };
  const routes = routeDrawings(map, problemGraph(problem), original, host);
  const cut = (r: LayoutResult) =>
    attachmentContacts(routes.draw(r).raw)
      .filter((c) => c.band === "defect")
      .map((c) => c.b);
  expect(cut(original)).toEqual(["line:ab"]);
  const result = chooseSketch(routes, problem);
  expect(routes.winners.map(([kind]) => kind)).toEqual(["detour"]);
  expect(bendCount(result)).toBe(bendCount(original));
  expect(result.edges.st).not.toEqual(original.edges.st);
  return { original, result, remaining: cut(result) };
}

test("a box detour also clears another arrow's path past a visit number", () => {
  const { original, result, remaining } = detour(false);
  expect(remaining).toEqual([]);
  expect(result.edges.ab.points[0]).toEqual(original.edges.ab.points[0]);
  expect(result.edges.ab.points.at(-1)).toEqual(
    original.edges.ab.points.at(-1),
  );
});

test("a box detour stays available when a second reroute needs extra bends", () => {
  const { original, result } = detour(true);
  expect(result.edges.ab).toEqual(original.edges.ab);
});
