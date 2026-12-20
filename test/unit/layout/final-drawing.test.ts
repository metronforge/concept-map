import { expect, test, vi } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import {
  finalDrawing,
  undoneDecisions,
} from "../../../src/layout/final-drawing.js";
import { jointSafety } from "../../../src/layout/joint-safety.js";
import { finishDrawing } from "../../../src/layout/finish-routes.js";
import { routeDrawings } from "../../../src/layout/route-drawings.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import fixture from "../../fixtures/map.json" with { type: "json" };
import { routingFixture } from "./same-rank-routing-fixture.js";

function badge(y: number) {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  map.edges.ab.badge = [35, y];
  return map;
}

const engine = badge(45);
const safe = jointSafety(stripGeometry(engine), engine, fontTableMeasurer);

test("publication restores the latest passing winner and records the decisions undone", () => {
  const { original } = routingFixture([]);
  const middle = structuredClone(original);
  const latest = badge(44.6);
  const draw = vi.fn((result: LayoutResult) =>
    result === middle ? latest : engine,
  );
  const resolved = finalDrawing(
    badge(43.5),
    badge(43),
    [
      ["placement", original],
      ["return", middle],
      ["detour", structuredClone(original)],
    ],
    engine,
    draw,
    safe,
  );
  expect(resolved).toBe(latest);
  expect(undoneDecisions.get(resolved)).toEqual(["joint", "detour"]);
  expect(draw).toHaveBeenCalledExactlyOnceWith(middle);
});

test("publication returns the engine if no earlier route passes", () => {
  const { original } = routingFixture([]);
  const candidate = badge(43.5);
  const resolved = finalDrawing(
    candidate,
    candidate,
    [
      ["free", original],
      ["relations", structuredClone(original)],
    ],
    engine,
    () => badge(43),
    safe,
  );
  expect(resolved).toBe(engine);
  expect(undoneDecisions.get(resolved)).toEqual(["relations", "free"]);
});

test("a passing final drawing does not replay earlier winners", () => {
  const { original } = routingFixture([]);
  const candidate = badge(44.6);
  const draw = vi.fn();
  const resolved = finalDrawing(
    badge(44.5),
    candidate,
    [["placement", original]],
    engine,
    draw,
    safe,
  );
  expect(resolved).toBe(candidate);
  expect(undoneDecisions.has(resolved)).toBe(false);
  expect(draw).not.toHaveBeenCalled();
});

test("a failed final route recovers the most recent safe placement", () => {
  const { source, graph, original, resolve } = routingFixture([]);
  const routes = routeDrawings(source, graph, original, fontTableMeasurer);
  const earlier = structuredClone(original);
  earlier.nodes.c[0] += 20;
  const last = structuredClone(earlier);
  last.nodes.c = [140, 120, 60, 36];
  routes.winners.push(["free", earlier], ["relations", last]);
  const { resolved } = finishDrawing(routes, resolve(last));
  expect(resolved.nodes.c.box).toEqual(resolve(earlier).nodes.c.box);
  expect(resolved.nodes.c.box).not.toEqual(resolve(original).nodes.c.box);
  expect(undoneDecisions.get(resolved)).toEqual(["relations"]);
});
