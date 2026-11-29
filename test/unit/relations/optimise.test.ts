import { expect, it } from "vitest";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective.js";
import { optimiseSingleArrow } from "../../../src/layout/relations/optimise.js";
import type { RelationGraph } from "../../../src/layout/relations/types.js";

it("straightens one free endpoint and certifies the optimum", () => {
  const graph: RelationGraph = {
    variables: ["fixed", "free"],
    sizes: [0, 0],
    edges: [
      {
        from: 0,
        to: 1,
        weight: 0,
        source: { kind: "anchor", id: "fixed", reverse: false },
      },
      {
        from: 1,
        to: 0,
        weight: 0,
        source: { kind: "anchor", id: "fixed", reverse: true },
      },
      {
        from: 0,
        to: 2,
        weight: 0,
        source: { kind: "relation", id: "floor", reverse: false },
      },
    ],
  };
  const term = { from: 1, to: 2, weight: 4, offset: 8 };
  const result = optimiseSingleArrow(graph, term, [0, 0, 0]);
  expect(result?.positions).toEqual([0, 0, 8]);
  expect(
    result &&
      checkObjectiveCertificate(
        graph,
        [term],
        result.positions,
        result.certificate,
      ),
  ).toBe(true);
});

it("declines an arrow whose floor prevents exact alignment", () => {
  const graph: RelationGraph = {
    variables: ["fixed", "free"],
    sizes: [0, 0],
    edges: [
      {
        from: 0,
        to: 1,
        weight: 0,
        source: { kind: "anchor", id: "fixed", reverse: false },
      },
      {
        from: 1,
        to: 0,
        weight: 0,
        source: { kind: "anchor", id: "fixed", reverse: true },
      },
      {
        from: 0,
        to: 2,
        weight: 12,
        source: { kind: "relation", id: "floor", reverse: false },
      },
    ],
  };
  const term = { from: 1, to: 2, weight: 4, offset: 8 };
  const result = optimiseSingleArrow(graph, term, [0, 0, 12]);
  expect(result).toBeNull();
});
