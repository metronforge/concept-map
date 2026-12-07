import { expect, it } from "vitest";
import { placeMixed } from "../../../src/layout/relations/mixed-place.js";
import { classifyMixed } from "../../../src/layout/relations/mixed-classify.js";
import { checkMixedGrid } from "../../../src/layout/relations/check-mixed-grid.js";
import { checkMixedContradiction } from "../../../src/layout/relations/check-mixed-contradiction.js";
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

// #199: feasibility fits five rows, but the signed fixedness searches of a
// full classification need ten, so classification gives no conclusion.
it("keeps a checked grid point when full classification exhausts its budget", () => {
  const rows = [sum(0)];
  expect(classifyMixed(graph, rows, 5)).toBeNull();
  const result = placeMixed(graph, rows, 5, 100);
  expect(result?.status).toBe("feasible");
  if (result?.status !== "feasible") return;
  expect(checkMixedGrid(graph, rows, result.point)).toBe(true);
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
