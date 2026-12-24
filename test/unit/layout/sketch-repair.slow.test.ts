import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import {
  routeDrawings,
  type Winner,
} from "../../../src/layout/route-drawings.js";
import { sketchSafety } from "../../../src/layout/sketch-safety.js";
import { shortenSketchRoutes } from "../../../src/layout/sketch-returns.js";
import { bendCount } from "../../../src/layout/sketch-bends.js";

import type { LayoutResult } from "../../../src/layout/types.js";

function pair(reverse: boolean, label?: string) {
  return SourceMapSchema.parse({
    format: 3,
    id: "s",
    title: "Pair",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
    },
    edges: {
      ab: { from: reverse ? "b" : "a", to: reverse ? "a" : "b", label },
    },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [50, 120] },
        { kind: "pin", node: "b", at: [270, 120] },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "Both",
        steps: [
          {
            id: "both",
            title: "Both",
            text: "Both",
            show: ["a", "b"],
            edges: ["ab"],
          },
        ],
      },
    ],
  });
}

// The engine reverses the pair. Restoring its order costs four bends until
// the router chooses a different pair of ports. Exercise both turn directions.
function alternatives(reverse: boolean, label?: string) {
  function drawing(
    nodes: LayoutResult["nodes"],
    points: [number, number][],
  ): LayoutResult {
    return {
      nodes,
      edges: {
        ab: {
          points: reverse ? points.reverse() : points,
          ...(label ? { label: [150, 80] as [number, number] } : {}),
        },
      },
      lanes: {},
    };
  }
  const engine = drawing({ a: [250, 60, 60, 40], b: [20, 220, 60, 40] }, [
    [280, 100],
    [280, 240],
    [80, 240],
  ]);
  const ordered = drawing({ a: [20, 60, 60, 40], b: [250, 220, 60, 40] }, [
    [50, 100],
    [50, 135],
    [150, 135],
    [150, 170],
    [280, 170],
    [280, 220],
  ]);
  return { engine, ordered };
}

test.each([
  [true, "link"],
  [false, "link"],
  [true, undefined],
  [false, undefined],
] as const)(
  "repairs sketch order within the engine bend count (reverse %s, label %s)",
  (reverse, label) => {
    const source = pair(reverse, label);
    const problem = buildProblem(source, measure.measure);
    const graph = problemGraph(problem);
    const { engine, ordered } = alternatives(reverse, label);
    const safe = sketchSafety(routeDrawings(source, graph, engine, measure));
    const winners: Winner[] = [];
    const result = shortenSketchRoutes(
      problem,
      graph,
      engine,
      engine,
      [ordered],
      bendCount,
      safe,
      winners,
    );
    expect(winners).toEqual([["shortcut", result]]);
    expect(result.nodes).toEqual(ordered.nodes);
    expect(bendCount(ordered)).toBe(4);
    expect(bendCount(result)).toBe(1);
    expect(safe(engine, result)).toBe(true);
    expect(Boolean(result.edges.ab.label)).toBe(Boolean(label));
  },
);
