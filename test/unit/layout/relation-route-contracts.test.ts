import { routeStatedFallback } from "../../../src/layout/stated-fallback.js";
import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { placeRelations } from "../../../src/layout/place-relations.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { createRouteInspector } from "../../../src/layout/inspect-routes.js";
import { routeMoved } from "../../../src/layout/route/channel-moved.js";

test("relation rerouting preserves a required self-loop side when channels fail", () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "loop",
    title: "Loop",
    layers: { l: { label: "Layer" } },
    nodes: { a: { label: "A", layer: "l" }, b: { label: "B", layer: "l" } },
    edges: { loop: { from: "a", to: "a" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: {
      hints: [
        {
          kind: "side",
          edge: "loop",
          end: "from",
          side: "top",
          strength: "required",
        },
        {
          kind: "side",
          edge: "loop",
          end: "to",
          side: "top",
          strength: "required",
        },
        {
          kind: "relation",
          node: "a",
          side: "right",
          of: "b",
          gap: 120,
          exact: true,
          strength: "required",
        },
      ],
    },
  });
  // Both ends share one port. The engine loop stays above the box; the
  // channel router cannot connect these coincident terminals.
  const original: LayoutResult = {
    nodes: { a: [0, 0, 60, 36], b: [100, 200, 60, 36] },
    edges: {
      loop: {
        points: [
          [30, 0],
          [30, -40],
          [0, -40],
          [0, -20],
          [30, -20],
          [30, 0],
        ],
      },
    },
    lanes: {},
  };
  const saved = structuredClone(original);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const nodes: LayoutResult["nodes"] = {
    a: [280, 0, 60, 36],
    b: [100, 200, 60, 36],
  };
  expect(routeMoved(graph, original, nodes, [400, 300])).toBeNull();
  const placed = placeRelations(
    source,
    problem,
    { kind: "placed", result: original, unsupported: [] },
    fontTableMeasurer,
    routeStatedFallback,
  );
  expect(placed.dropped).toEqual([]);
  expect(placed.result.nodes).toEqual(nodes);
  expect(placed.result.edges.loop.points).toEqual([
    [310, 0],
    [310, -40],
    [280, -40],
    [280, -20],
    [310, -20],
    [310, 0],
  ]);
  expect(
    createRouteInspector(
      source,
      graph,
      original,
      fontTableMeasurer,
    )(placed.result),
  ).toEqual([]);
  expect(original).toEqual(saved);
});
