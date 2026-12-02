import { expect, it } from "vitest";
import { projectMixedContradiction } from "../../../src/layout/relations/mixed-contradiction.js";
import { checkMixedContradiction } from "../../../src/layout/relations/check-mixed-contradiction.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";

const graph = {
  variables: ["a", "b"],
  edges: [
    { from: 1, to: 0, weight: -1 },
    { from: 2, to: 0, weight: -1 },
  ],
};
const sum = (constant: number | bigint): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 2 },
    { variable: "b", coefficient: 2 },
  ],
  constant,
});

it("checks a conflict requiring both bounds and a general equality", () => {
  for (const edges of [graph.edges, [...graph.edges].reverse()]) {
    const input = { ...graph, edges };
    const proof = projectMixedContradiction(input, [sum(6)], 100);
    expect(proof).not.toBeNull();
    expect(checkMixedContradiction(input, [sum(6)], proof!)).toBe(true);
    expect(proof!.bounds.every((r) => r.numerator > 0n)).toBe(true);
    expect(checkMixedContradiction(input, [sum(4)], proof!)).toBe(false);
    expect(projectMixedContradiction(input, [sum(4)], 100)).toBeNull();
    expect(projectMixedContradiction(input, [sum(0)], 100)).toBeNull();
  }
});

it("stops before exceeding the total input and generated row budget", () => {
  // Four input rows fit, but the two opposite equality rows must be projected.
  expect(projectMixedContradiction(graph, [sum(6)], 3)).toBeNull();
  expect(projectMixedContradiction(graph, [sum(6)], 4)).toBeNull();
  // Four inputs + three first projections (one carried) + one final pair.
  expect(projectMixedContradiction(graph, [sum(6)], 7)).toBeNull();
  expect(projectMixedContradiction(graph, [sum(6)], 8)).not.toBeNull();
  expect(projectMixedContradiction(graph, [sum(6)], 100)).not.toBeNull();
  for (const budget of [-1, 0.5, Infinity, NaN])
    expect(() => projectMixedContradiction(graph, [], budget)).toThrow();
});

it("keeps exact bigint and signed equality weights", () => {
  const rows = [sum(18014398509481985n), sum(18014398509481986n)];
  const proof = projectMixedContradiction({ ...graph, edges: [] }, rows, 100);
  expect(proof).not.toBeNull();
  expect(checkMixedContradiction({ ...graph, edges: [] }, rows, proof!)).toBe(
    true,
  );
  expect(proof!.equalities.some((r) => r.numerator < 0n)).toBe(true);
});

it("handles empty systems, repeated terms and constant contradictions", () => {
  expect(
    projectMixedContradiction({ variables: [], edges: [] }, [], 0),
  ).toBeNull();
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [
        { variable: "a", coefficient: 1 },
        { variable: "a", coefficient: -1 },
      ],
      constant: 1,
    },
  ];
  const proof = projectMixedContradiction(graph, rows, 10);
  expect(checkMixedContradiction(graph, rows, proof!)).toBe(true);
  const constant = { variables: [], edges: [{ from: 0, to: 0, weight: 1 }] };
  expect(
    checkMixedContradiction(
      constant,
      [],
      projectMixedContradiction(constant, [], 1)!,
    ),
  ).toBe(true);
});

it("rejects malformed or tampered source weights", () => {
  const proof = projectMixedContradiction(graph, [sum(6)], 100)!;
  for (const changed of [
    { ...proof, bounds: [] },
    { ...proof, equalities: [] },
    { ...proof, bounds: [zero, ...proof.bounds.slice(1)] },
    { ...proof, bounds: [ratio(-1n), ...proof.bounds.slice(1)] },
    { ...proof, equalities: [{ numerator: 1n, denominator: 0n }] },
    { ...proof, equalities: [{ numerator: 1n, denominator: -1n }] },
  ])
    expect(checkMixedContradiction(graph, [sum(6)], changed)).toBe(false);
});

it("rejects duplicate, unknown and unsafe linear inputs", () => {
  expect(() =>
    projectMixedContradiction({ ...graph, variables: ["a", "a"] }, [], 100),
  ).toThrow();
  for (const row of [
    { ...sum(1), terms: [{ variable: "missing", coefficient: 1 }] },
    sum(Number.MAX_SAFE_INTEGER + 1),
    { ...sum(1), terms: [{ variable: "a", coefficient: 0.5 }] },
  ])
    expect(() => projectMixedContradiction(graph, [row], 100)).toThrow();
});
