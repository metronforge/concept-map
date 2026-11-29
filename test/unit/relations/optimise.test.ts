import { expect, it } from "vitest";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective.js";
import {
  optimiseArrows,
  optimiseSingleArrow,
} from "../../../src/layout/relations/optimise.js";
import {
  reduceArrowObjective,
  reducedCost,
} from "../../../src/layout/relations/reduce-objective.js";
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

it("certifies the best feasible position when a floor prevents alignment", () => {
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
  const result = optimiseSingleArrow(graph, term, [0, 0, 20]);
  expect(result?.positions).toEqual([0, 0, 12]);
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

it("straightens two arrows from one fixed box with one certificate", () => {
  const graph: RelationGraph = {
    variables: ["fixed", "left", "right"],
    sizes: [0, 0, 0],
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
        source: { kind: "relation", id: "left", reverse: false },
      },
      {
        from: 0,
        to: 3,
        weight: 0,
        source: { kind: "relation", id: "right", reverse: false },
      },
    ],
  };
  const terms = [
    { from: 1, to: 2, weight: 4, offset: 8 },
    { from: 1, to: 3, weight: 2, offset: 12 },
  ];
  const result = optimiseArrows(graph, terms, [0, 0, 0, 0]);
  expect(result?.positions).toEqual([0, 0, 8, 12]);
  expect(
    result &&
      checkObjectiveCertificate(
        graph,
        terms,
        result.positions,
        result.certificate,
      ),
  ).toBe(true);
});

it("reduces multiple arrow terms to exact integer bound costs", () => {
  const graph: RelationGraph = {
    variables: ["a", "b"],
    sizes: [0, 0],
    edges: [],
  };
  const terms = [
    { from: 1, to: 2, weight: 4, offset: 8 },
    { from: 2, to: 1, weight: 2, offset: -4 },
  ];
  const reduced = reduceArrowObjective(graph, terms);
  expect(
    reduced.graph.edges.map(({ from, to, weight }) => [from, to, weight]),
  ).toEqual([
    [1, 3, 0],
    [2, 3, -8],
    [2, 4, 0],
    [1, 4, 4],
  ]);
  expect(reducedCost(reduced, [0, 0, 12, 4, 12])).toBe(32n);
  expect(reducedCost(reduced, [0, 0, 12, 5, 12])).toBe(40n);
});
