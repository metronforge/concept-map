import { expect, it } from "vitest";
import {
  arrowObjective,
  objectiveCost,
} from "../../../src/layout/relations/objective.js";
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
