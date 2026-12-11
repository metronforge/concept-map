import { expect, test } from "vitest";
import { sketchOrder } from "../../../src/layout/sketch-agreement.js";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { geometryMetrics } from "../../../scripts/comparison/metrics.mjs";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import type { Placer } from "../../../src/layout/ports.js";
import { asPlacer } from "../../../src/layout/legacy.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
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
  expect(geometryMetrics(source, resolved).bends).toBe(2);
});

test("preferred book sketches reduce bends across the collection", async () => {
  let bends = 0;
  for (const { manual } of bookMaps()) {
    const source = sketchSource(manual);
    const resolved = await layout(source, elkEngine);
    bends += geometryMetrics(source, resolved).bends;
  }
  expect(bends).toBeLessThanOrEqual(788);
}, 60_000); // Lays out all 23 book sketches twice (existing and joint); CI runners are slower.

test("preferred sketches keep at least 91 of 114 hand-rank pairs", async () => {
  let matching = 0;
  let pairs = 0;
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
        pairs++;
        if (hand === drawn) matching++;
      }
  }
  expect(pairs).toBe(114);
  expect(matching).toBeGreaterThanOrEqual(91);
}, 60_000); // Lays out all 23 book sketches; CI runners are slower.

test("equally straight drawings move independent boxes toward their sketch pins", async () => {
  const source = {
    format: 3,
    id: "pair",
    title: "Pair",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
    },
    edges: {},
    scenarios: [
      {
        id: "pair",
        label: "Pair",
        steps: [
          {
            id: "both",
            title: "Both",
            text: "Show both boxes.",
            show: ["a", "b"],
            edges: [],
          },
        ],
      },
    ],
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [100, 100] },
        { kind: "pin", node: "b", at: [400, 100] },
      ],
    },
  };
  const placer = asPlacer(elkEngine);
  const engine: typeof elkEngine & Placer = {
    ...elkEngine,
    ...placer,
    async place(problem) {
      const placed = await placer.place(problem);
      placed.nodes.b[0] += 60;
      return placed;
    },
  };
  const resolved = await layout(source, engine);
  const centre = (id: string) => {
    const [x, , width] = resolved.nodes[id].box;
    return x + width / 2;
  };
  expect(centre("b") - centre("a")).toBe(300);
});

test("a sketch arrow avoids intervening boxes without adding bends", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "4-4")!;
  const source = sketchSource(manual);
  const resolved = await layout(source, dagreEngine);
  const report = check(source, resolved);
  expect(
    report.lines.boxes.filter(
      (contact) =>
        contact.band === "defect" && contact.b === "line:dispatch_fresh",
    ),
  ).toEqual([]);
  expect(report.hard).toBeLessThanOrEqual(3);
  expect(report.crossings.count).toBeLessThanOrEqual(1);
  expect(geometryMetrics(source, resolved).bends).toBeLessThanOrEqual(13);
});

test("diagonal sketch arrows keep hand order within the original bend count", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "3-3")!;
  const source = sketchSource(manual);
  const resolved = await layout(source, dagreEngine);
  const centreX = (id: string) => {
    const [x, , width] = resolved.nodes[id].box;
    return x + width / 2;
  };
  expect(centreX("read")).toBeLessThan(centreX("error"));
  expect(centreX("fixture")).toBeLessThan(centreX("hookEnd"));
  expect(geometryMetrics(source, resolved).bends).toBeLessThanOrEqual(2);
});

test("a straight return keeps all eight sketch pairs within nine bends", async () => {
  const { manual } = bookMaps().find((entry) => entry.id === "2-1")!;
  const source = sketchSource(manual);
  const resolved = await layout(source, dagreEngine);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const boxes = Object.fromEntries(
    Object.entries(resolved.nodes).map(([id, node]) => [id, node.box]),
  );
  expect(sketchOrder(problem, boxes)).toBe(8);
  expect(geometryMetrics(source, resolved)).toMatchObject({
    hard: 0,
    crossings: 0,
    bends: 9,
  });
});

test.each([
  ["4-3", 4, 10],
  ["6-1", 6, 8],
] as const)(
  "shorter arrows preserve sketch order on %s",
  async (id, matches, cap) => {
    const { manual } = bookMaps().find((entry) => entry.id === id)!;
    const source = sketchSource(manual);
    const resolved = await layout(source, dagreEngine);
    const boxes = Object.fromEntries(
      Object.entries(resolved.nodes).map(([id, node]) => [id, node.box]),
    );
    expect(
      sketchOrder(buildProblem(source, fontTableMeasurer.measure), boxes),
    ).toBeGreaterThanOrEqual(matches);
    const metrics = geometryMetrics(source, resolved);
    expect(metrics).toMatchObject({ hard: 0, crossings: 0 });
    expect(metrics.bends).toBeLessThanOrEqual(cap);
  },
);
