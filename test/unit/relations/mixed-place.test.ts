import { expect, it } from "vitest";
import { placeMixed } from "../../../src/layout/relations/mixed-place.js";
import { classifyMixed } from "../../../src/layout/relations/mixed-classify.js";
import { checkMixedGrid } from "../../../src/layout/relations/check-mixed-grid.js";
import { checkMixedContradiction } from "../../../src/layout/relations/check-mixed-contradiction.js";
import { checkGridContradiction } from "../../../src/layout/relations/check-grid-contradiction.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const graph = {
  variables: ["a", "b"],
  edges: [
    { from: 0, to: 1, weight: 0 },
    { from: 0, to: 2, weight: 0 },
  ],
};
const sum = (constant: number): LinearRelation => ({
  kind: "linear",
  terms: graph.variables.map((variable) => ({ variable, coefficient: 1 })),
  constant,
});

// Missing partition from solver-state research: rationally feasible equalities
// with no integer solution must be proved impossible, not called undecided.
it("certifies a grid contradiction independently of the grid search budget", () => {
  const input = { variables: ["x"], edges: [] };
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [{ variable: "x", coefficient: 2 }],
      constant: 1,
    },
  ];
  for (const maxNodes of [0, 100]) {
    const result = placeMixed(input, rows, 100, maxNodes);
    expect(result?.status).toBe("gridContradictory");
    if (result?.status !== "gridContradictory") continue;
    expect(checkGridContradiction(input.variables, rows, result.proof)).toBe(
      true,
    );
  }
});

// #199: six nonnegative coordinates summing to 0. Feasibility needs 23 rows,
// the signed fixedness searches of a full classification need 26 (measured),
// so with 23 rows classification gives no conclusion and placement must not
// depend on it.
it("keeps a checked grid point when full classification exhausts its budget", () => {
  const variables = Array.from({ length: 6 }, (_, i) => `x${i}`);
  const six = {
    variables,
    edges: variables.map((_, i) => ({ from: 0, to: i + 1, weight: 0 })),
  };
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: variables.map((variable) => ({ variable, coefficient: 1 })),
      constant: 0,
    },
  ];
  expect(classifyMixed(six, rows, 23)).toBeNull();
  expect(classifyMixed(six, rows, 26)).not.toBeNull();
  const result = placeMixed(six, rows, 23, 100);
  expect(result?.status).toBe("feasible");
  if (result?.status !== "feasible") return;
  expect(checkMixedGrid(six, rows, result.point)).toBe(true);
});

it("returns a checked contradiction, and nothing when the search is exhausted", () => {
  const rows = [sum(-1)];
  const result = placeMixed(graph, rows, 100, 100);
  expect(result?.status).toBe("contradictory");
  if (result?.status !== "contradictory") return;
  expect(checkMixedContradiction(graph, rows, result.proof)).toBe(true);
  // An exhausted search is undecided, never a contradiction.
  expect(placeMixed(graph, rows, 0, 100)).toBeNull();
});

// Solver-state research: coordinate windows miss sparse integer solutions.
it("places sparse equality lattices beyond the coordinate window", () => {
  for (const spacing of [10, 50, 61, -61]) {
    const input = {
      variables: ["x", "y"],
      edges: [{ from: 0, to: 1, weight: 5 }],
    };
    const rows: LinearRelation[] = [
      {
        kind: "linear",
        terms: [
          { variable: "x", coefficient: 1 },
          { variable: "y", coefficient: -spacing },
        ],
        constant: 0,
      },
    ];
    const result = placeMixed(input, rows, 100, 100);
    expect(result?.status, `spacing ${spacing}`).toBe("feasible");
    if (result?.status !== "feasible") continue;
    expect(checkMixedGrid(input, rows, result.point)).toBe(true);
  }
});

it("finds a checked second grid seed when the rational first needs search", () => {
  const input = {
    variables: ["x", "y"],
    edges: [{ from: 0, to: 1, weight: 1 }],
  };
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [
        { variable: "x", coefficient: 1 },
        { variable: "y", coefficient: -2 },
      ],
      constant: 0,
    },
  ];
  // The boundary point (1, 1/2) cannot pass a zero-node grid search.
  // Its positive equality-preserving shift is (2, 1), already integral.
  const placement = placeMixed(input, rows, 100, 0);
  expect(placement).toEqual({
    status: "feasible",
    point: [
      { numerator: 2n, denominator: 1n },
      { numerator: 1n, denominator: 1n },
    ],
  });

  // x <= 1 removes that shift. The equality alone still has integer points,
  // so the failed search has no equality-only grid contradiction certificate.
  const fixed = {
    ...input,
    edges: [...input.edges, { from: 1, to: 0, weight: -1 }],
  };
  expect(placeMixed(fixed, rows, 100, 0)).toBeNull();
});
