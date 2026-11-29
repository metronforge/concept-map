import { expect, it } from "vitest";
import {
  arrowObjective,
  objectiveCost,
} from "../../../src/layout/relations/objective.js";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective.js";
import type { LayoutProblem } from "../../../src/layout/problem.js";
import type { RelationGraph } from "../../../src/layout/relations/types.js";

const graph: RelationGraph = {
  variables: ["a", "b", "c"],
  sizes: [64, 192, 0],
  edges: [],
};
const problem: LayoutProblem = {
  nodes: [],
  groups: [],
  edges: [
    { id: "main", from: "a", to: "b" },
    { id: "side", from: "b", to: "c" },
    { id: "back", from: "c", to: "a" },
  ],
  constraints: [
    { kind: "mainPath", strength: "preferred", edges: ["main"] },
    { kind: "free", strength: "preferred", edge: "back" },
  ],
};

it("weights main arrows above ordinary arrows and returns", () => {
  expect(arrowObjective(problem, graph)).toEqual([
    { from: 1, to: 2, weight: 4, offset: -128 },
    { from: 2, to: 3, weight: 2, offset: 192 },
    { from: 3, to: 1, weight: 1, offset: -64 },
  ]);
});

it("scores box-center alignment in exact half-ticks", () => {
  const objective = arrowObjective(problem, graph);
  expect(objectiveCost(objective, [0, 0, 0, 0])).toBe(960n);
});

it("checks a matching primal and dual objective independently", () => {
  const constrained: RelationGraph = {
    variables: ["a", "b"],
    sizes: [0, 0],
    edges: [
      {
        from: 0,
        to: 1,
        weight: 0,
        source: { kind: "anchor", id: "a", reverse: false },
      },
      {
        from: 1,
        to: 0,
        weight: 0,
        source: { kind: "anchor", id: "a", reverse: true },
      },
      {
        from: 1,
        to: 2,
        weight: 2,
        source: { kind: "relation", id: "gap", reverse: false },
      },
    ],
  };
  const terms = [{ from: 1, to: 2, weight: 1, offset: 0 }];
  const positions = [0, 0, 2];
  expect(
    checkObjectiveCertificate(constrained, terms, positions, {
      slopes: [-1],
      flows: [0, 0, 2],
    }),
  ).toBe(true);
  expect(
    checkObjectiveCertificate(constrained, terms, positions, {
      slopes: [-1],
      flows: [0, 0, 1],
    }),
  ).toBe(false);
  expect(
    checkObjectiveCertificate(constrained, terms, [0, 0, 1], {
      slopes: [-1],
      flows: [0, 0, 2],
    }),
  ).toBe(false);
});
