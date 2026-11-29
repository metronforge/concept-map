import { expect, it } from "vitest";
import fc from "fast-check";
import { relationBounds } from "../../../src/layout/relations/bounds.js";
import {
  checkRelationBoundPaths,
  checkRelationBoundStatus,
} from "../../../src/layout/relations/check-witness.js";
import { explainRelations } from "../../../src/layout/relations/explain.js";
import { normalizeRelations } from "../../../src/layout/relations/normalize.js";
import { enumerate, systems } from "./systems.js";

it("rejects an explanation status that disagrees with checked bounds", () => {
  const system = {
    variables: [
      { id: "a", size: 0 },
      { id: "b", size: 0 },
    ],
    anchors: [{ id: "origin", variable: "a", position: 0 }],
    relations: [
      { id: "ab", from: "a", to: "b", kind: "minimum" as const, gap: 2 },
    ],
  };
  const report = explainRelations(system);
  const graph = normalizeRelations(system);
  expect(checkRelationBoundStatus(graph, report.bounds!, report.status)).toBe(
    true,
  );
  expect(checkRelationBoundStatus(graph, report.bounds!, "determined")).toBe(
    false,
  );
  const fixed = {
    ...system,
    anchors: [...system.anchors, { id: "end", variable: "b", position: 2 }],
  };
  const fixedReport = explainRelations(fixed);
  expect(
    checkRelationBoundStatus(
      normalizeRelations(fixed),
      fixedReport.bounds!,
      "underdetermined",
    ),
  ).toBe(false);
});

it("finds finite and unbounded ends of each feasible interval", () => {
  const graph = normalizeRelations({
    variables: ["a", "b", "c", "d", "e"].map((id) => ({ id, size: 0 })),
    anchors: [
      { id: "start", variable: "a", position: 0 },
      { id: "end", variable: "c", position: 5 },
    ],
    relations: [
      { id: "ab", from: "a", to: "b", kind: "minimum", gap: 2 },
      { id: "bc", from: "b", to: "c", kind: "minimum", gap: 0 },
      { id: "ae", from: "a", to: "e", kind: "minimum", gap: 3 },
    ],
  });
  const bounds = relationBounds(graph);
  expect(
    bounds.map(({ variable, lower, upper }) => ({ variable, lower, upper })),
  ).toEqual([
    { variable: "a", lower: 0, upper: 0 },
    { variable: "b", lower: 128, upper: 320 },
    { variable: "c", lower: 320, upper: 320 },
    { variable: "d", lower: null, upper: null },
    { variable: "e", lower: 192, upper: null },
  ]);
  expect(bounds.map(({ determined }) => determined)).toEqual([
    true,
    false,
    true,
    false,
    false,
  ]);
  expect(checkRelationBoundPaths(graph, bounds)).toBe(true);
  expect(bounds[1]).toHaveProperty("lowerAttainment", [0, 0, 128, 320, 0, 192]);
  expect(bounds[1]).toHaveProperty("upperAttainment", [0, 0, 320, 320, 0, 192]);
  expect(bounds[3].lowerRay?.variables).toEqual(["d"]);
  expect(bounds[3].upperRay?.variables).toEqual(["d"]);
  expect(bounds[4].upperRay?.variables).toEqual(["e"]);
  const forged = structuredClone(bounds);
  forged[1].upper = 256;
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[1] = { ...bounds[1], upperPath: bounds[1].lowerPath };
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[1] = { ...bounds[1], lower: null, lowerPath: null };
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[1] = { ...bounds[1] };
  Object.assign(forged[1], { lowerAttainment: [0, 0, 129, 320, 0, 192] });
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[1] = { ...bounds[1], determined: true };
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[1] = bounds[1];
  forged[4] = {
    ...bounds[4],
    upperRay: { ...bounds[4].upperRay!, variables: ["a", "e"] },
  };
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
  forged[4] = {
    ...bounds[4],
    upperRay: { ...bounds[4].upperRay!, placement: [0, 0, 0, 0, 0, 0] },
  };
  expect(checkRelationBoundPaths(graph, forged)).toBe(false);
});

it("reuses a feasible prefix placement when proving interval endpoints", () => {
  const graph = normalizeRelations({
    variables: ["a", "b", "c"].map((id) => ({ id, size: 0 })),
    anchors: [
      { id: "start", variable: "a", position: 0 },
      { id: "end", variable: "b", position: 5 },
    ],
    relations: [],
  });
  const placement = [0, 0, 320, 448];
  const bounds = relationBounds(graph, placement);
  expect(bounds[1].upperAttainment).toEqual(placement);
  expect(checkRelationBoundPaths(graph, bounds)).toBe(true);
});

it("proves both interval ends on random feasible systems", () => {
  fc.assert(
    fc.property(systems, (system) => {
      const graph = normalizeRelations(system);
      const forward = enumerate(graph);
      if (forward.positiveCycle) return;
      const reversed = {
        ...graph,
        edges: graph.edges.map((edge) => ({
          ...edge,
          from: edge.to,
          to: edge.from,
        })),
      };
      const backward = enumerate(reversed);
      const bounds = relationBounds(graph);
      expect(checkRelationBoundPaths(graph, bounds)).toBe(true);
      for (const [i, bound] of bounds.entries()) {
        const lower = forward.fromOrigin[i + 1];
        const negativeUpper = backward.fromOrigin[i + 1];
        expect(bound.lower).toBe(lower === -Infinity ? null : lower);
        expect(bound.upper).toBe(
          negativeUpper === -Infinity
            ? null
            : negativeUpper === 0
              ? 0
              : -negativeUpper,
        );
        expect(bound.determined).toBe(
          lower !== -Infinity &&
            negativeUpper !== -Infinity &&
            lower === -negativeUpper,
        );
      }
    }),
    { numRuns: 1000, seed: 93 },
  );
});
