import { expect, test, vi } from "vitest";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { safeSketch, sketchSafety } from "../../../src/layout/sketch-safety.js";
import { safeJointSketch } from "../../../src/layout/joint-safety.js";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import { routeDrawings } from "../../../src/layout/route-drawings.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

function obstruction() {
  const f = routingFixture([]);
  const hit = structuredClone(f.original);
  hit.nodes.c = [140, 120, 60, 36];
  return { ...f, hit };
}

test("safeSketch checks both the current sketch and the engine", () => {
  const { source, graph, original, hit } = obstruction();
  const safe = (engine: typeof original, winner: typeof original) =>
    safeSketch(
      source,
      graph,
      engine,
      structuredClone(hit),
      measure,
      undefined,
      winner,
    );
  expect(safe(hit, hit)).toBe(true);
  expect(safe(original, hit)).toBe(false);
  expect(safe(hit, original)).toBe(false);
});

test("a joint sketch cannot restore a defect cleared by either reference", () => {
  const { source, before, hit, resolve } = obstruction();
  const bad = resolve(hit);
  const safe = (engine: typeof before, winner: typeof before) =>
    safeJointSketch(
      source,
      engine,
      structuredClone(bad),
      measure,
      undefined,
      winner,
    );
  expect(safe(bad, bad)).toBe(true);
  expect(safe(before, bad)).toBe(false);
  expect(safe(bad, before)).toBe(false);
});

test("the inspector keeps the engine through retries and reports incumbent conflicts", () => {
  const { source, graph, original, hit } = obstruction();
  const inspect = (engine: typeof original, winner: typeof original) =>
    inspectRoutes(routeDrawings(source, graph, engine, measure), winner);
  const retry = inspect(original, hit);
  expect(retry(hit)).toEqual(["ab"]);
  expect(retry(original)).toEqual([]);
  expect(retry(structuredClone(hit))).toEqual(["ab"]);
  expect(inspect(hit, original)(hit)).toEqual(["ab"]);
  expect(inspect(hit, hit)(hit)).toEqual([]);
});

test("the engine and winner are measured once across raw and refined retries", () => {
  const { source, graph, original } = routingFixture([]);
  source.edges.ab.label = "Continue";
  graph.edges[0].label = { text: "Continue", width: 48, height: 12 };
  original.edges.ab.label = [130, 80];
  const labels = vi.fn(measure.measure);
  const host = { name: "counted", measure: labels };
  const routes = routeDrawings(source, graph, original, host, {
    widthEm: 1000,
    measurer: host,
  });
  const winner = structuredClone(original);
  const safe = sketchSafety(routes);
  const inspect = inspectRoutes(routes, winner);
  const attempts = [structuredClone(original), structuredClone(original)];
  for (const attempt of attempts) {
    expect(safe(winner, attempt)).toBe(true);
    expect(inspect(attempt)).toEqual([]);
  }
  expect(
    labels.mock.calls.filter(([text]) => text === "Continue"),
  ).toHaveLength(4);
});
