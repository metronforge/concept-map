import { expect, test } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { geometryMetrics } from "../../../scripts/comparison/metrics.mjs";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { layout } from "../../../src/layout/index.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { routeSketch } from "../../../src/layout/sketch-route.js";
import { resolveMeasured } from "../../../src/layout/resolve-measured.js";
import { placeAnnotations } from "../../../src/layout/stages/placement.js";
import { check } from "../../../src/layout/stages/report.js";
import { checkConstraints } from "../../../src/layout/stages/constraints.js";

test("a preferred sketch accepts only a routed drawing without new defects or crossings", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "1-2")!;
  const source = sketchSource(manual);
  const measure = fontTableMeasurer;
  const problem = buildProblem(source, measure.measure);
  const graph = problemGraph(problem);
  const original = await elkEngine.place(problem);
  const routed = routeSketch(source, problem, graph, original, measure);
  const report = (result: typeof original) =>
    check(
      source,
      placeAnnotations(resolveMeasured(source, graph, result, measure)),
    );
  expect(report(routed).crossings.count).toBeLessThanOrEqual(
    report(original).crossings.count,
  );
  expect(report(routed).hard).toBeLessThanOrEqual(report(original).hard);
  const before = placeAnnotations(
    resolveMeasured(source, graph, original, measure),
  );
  const after = await layout(source, elkEngine);
  expect(geometryMetrics(source, after).bends).toBeLessThan(
    geometryMetrics(source, before).bends,
  );
});

test("a preferred sketch keeps boxes inside required lanes", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "1-3")!;
  const source = sketchSource(manual);
  const measure = fontTableMeasurer;
  const problem = buildProblem(source, measure.measure);
  const graph = problemGraph(problem);
  const original = await elkEngine.place(problem);
  const routed = routeSketch(source, problem, graph, original, measure);
  const resolved = placeAnnotations(
    resolveMeasured(source, graph, routed, measure),
  );
  expect(
    checkConstraints(source, resolved).filter(
      (constraint) => constraint.strength === "required" && !constraint.holds,
    ),
  ).toEqual([]);
  const before = placeAnnotations(
    resolveMeasured(source, graph, original, measure),
  );
  expect(geometryMetrics(source, resolved).bends).toBeLessThan(
    geometryMetrics(source, before).bends,
  );
});

test("a preferred sketch chooses the safer route with fewer bends", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "6-2")!;
  const source = sketchSource(manual);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const original = await elkEngine.place(problem);
  const routed = routeSketch(
    source,
    problem,
    graph,
    original,
    fontTableMeasurer,
  );
  const resolved = placeAnnotations(
    resolveMeasured(source, graph, routed, fontTableMeasurer),
  );
  expect(geometryMetrics(source, resolved).bends).toBe(4);
});

test("routing all moved arrows together reduces book sketch bends", async () => {
  let bends = 0;
  for (const { manual } of bookMaps()) {
    const source = sketchSource(manual);
    const resolved = await layout(source, elkEngine);
    bends += geometryMetrics(source, resolved).bends;
  }
  expect(bends).toBeLessThanOrEqual(698);
}, 15_000);

test("preferred sketches improve the order of boxes sharing a hand rank", async () => {
  let matching = 0;
  for (const { manual } of bookMaps()) {
    const source = sketchSource(manual);
    const resolved = await layout(source, elkEngine);
    const rank = source.direction === "right" ? 0 : 1;
    const cross = 1 - rank;
    const centre = (box: [number, number, number, number], axis: number) =>
      box[axis] + box[axis + 2] / 2;
    const ids = Object.keys(manual.nodes);
    for (const [index, first] of ids.entries())
      for (const second of ids.slice(index + 1)) {
        const a = manual.nodes[first].box;
        const b = manual.nodes[second].box;
        if (centre(a, rank) !== centre(b, rank)) continue;
        const hand = Math.sign(centre(a, cross) - centre(b, cross));
        if (!hand) continue;
        const drawn = Math.sign(
          centre(resolved.nodes[first].box, cross) -
            centre(resolved.nodes[second].box, cross),
        );
        if (hand === drawn) matching++;
      }
  }
  expect(matching).toBeGreaterThan(64);
}, 20_000);

test("leftward placement keeps the shorter route for map 1-2", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "1-2")!;
  const source = sketchSource(manual);
  const resolved = await layout(source, elkEngine);
  expect(geometryMetrics(source, resolved).bends).toBeLessThanOrEqual(16);
});

test("dagre preferred sketch reroutes the book map without adding bends", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "4-2")!;
  const source = sketchSource(manual);
  const resolved = await layout(source, dagreEngine);
  expect(geometryMetrics(source, resolved).bends).toBe(8);
});
