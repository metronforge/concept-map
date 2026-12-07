import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { simplexMixed } from "../../../src/layout/relations/affine-simplex.js";
import type { L1Term } from "../../../src/layout/relations/affine-simplex.js";
import { solveLp } from "../../../src/layout/relations/exact-simplex.js";
import { projectMixedFeasible } from "../../../src/layout/relations/mixed-feasible.js";
import { projectMixedContradiction } from "../../../src/layout/relations/mixed-contradiction.js";
import { checkMixedFeasible } from "../../../src/layout/relations/check-mixed-feasible.js";
import { checkMixedContradiction } from "../../../src/layout/relations/check-mixed-contradiction.js";
import { optimiseArrows } from "../../../src/layout/relations/optimise.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";
import type { MixedGraph } from "../../../src/layout/relations/mixed-rows.js";
import type { RelationGraph } from "../../../src/layout/relations/types.js";

const names = (n: number) => Array.from({ length: n }, (_, i) => `x${i}`);

// Small mixed systems: difference bounds (vertex 0 is the origin) and
// equality rows with small integer coefficients.
const mixed = fc.integer({ min: 1, max: 4 }).chain((n) =>
  fc.record({
    graph: fc.record({
      variables: fc.constant(names(n)),
      edges: fc.array(
        fc
          .record({
            from: fc.integer({ min: 0, max: n }),
            to: fc.integer({ min: 0, max: n }),
            weight: fc.integer({ min: -6, max: 6 }),
          })
          .filter(({ from, to }) => from !== to),
        { maxLength: 6 },
      ),
    }),
    rows: fc.array(
      fc.record({
        coefficients: fc.array(fc.integer({ min: -2, max: 2 }), {
          minLength: n,
          maxLength: n,
        }),
        constant: fc.integer({ min: -4, max: 4 }),
      }),
      { maxLength: 2 },
    ),
  }),
);

const linear = (
  variables: string[],
  rows: { coefficients: number[]; constant: number }[],
): LinearRelation[] =>
  rows.map(({ coefficients, constant }) => ({
    kind: "linear",
    terms: coefficients.map((coefficient, i) => ({
      variable: variables[i],
      coefficient,
    })),
    constant,
  }));

describe("exact simplex over the rationals", () => {
  it("finds the optimum and a certificate on two textbook programs", () => {
    // min x + y with x >= 1, y >= 2, x + y >= 4: optimum 4.
    const rows = [
      { cells: [ratio(1n), zero], bound: ratio(1n) },
      { cells: [zero, ratio(1n)], bound: ratio(2n) },
      { cells: [ratio(1n), ratio(1n)], bound: ratio(4n) },
    ];
    const optimum = solveLp(rows, 2, [ratio(1n), ratio(1n)]);
    expect(optimum).toMatchObject({ status: "optimal", value: ratio(4n) });
    // x >= 1 and −x >= 0: λ = (1, 1) gives 0·x >= 1.
    const none = solveLp(
      [
        { cells: [ratio(1n)], bound: ratio(1n) },
        { cells: [ratio(-1n)], bound: zero },
      ],
      1,
    );
    expect(none.status).toBe("infeasible");
    if (none.status === "infeasible")
      expect(none.weights.every((w) => w.numerator > 0n)).toBe(true);
  });

  it("agrees with Fourier–Motzkin and every result passes its checker", () => {
    let compared = 0;
    fc.assert(
      fc.property(mixed, ({ graph, rows: specs }) => {
        const rows = linear(graph.variables, specs);
        const outcome = simplexMixed(graph, rows);
        if (outcome.status === "feasible")
          expect(checkMixedFeasible(graph, rows, outcome.point)).toBe(true);
        else
          expect(checkMixedContradiction(graph, rows, outcome.proof)).toBe(
            true,
          );
        const feasible = projectMixedFeasible(graph, rows, 4000);
        const contradiction = feasible
          ? null
          : projectMixedContradiction(graph, rows, 4000);
        if (!feasible && !contradiction) return;
        compared++;
        expect(outcome.status).toBe(feasible ? "feasible" : "contradictory");
      }),
      { numRuns: 500, seed: 307 },
    );
    expect(compared).toBeGreaterThan(400);
  });

  it("matches or beats the min-cost flow L1 optimum on difference systems", () => {
    const system = fc.integer({ min: 2, max: 5 }).chain((n) =>
      fc.record({
        n: fc.constant(n),
        point: fc.array(fc.integer({ min: -8, max: 8 }), {
          minLength: n,
          maxLength: n,
        }),
        edges: fc.array(
          fc.record({
            from: fc.integer({ min: 0, max: n }),
            to: fc.integer({ min: 0, max: n }),
            slack: fc.integer({ min: 0, max: 3 }),
          }),
          { maxLength: 6 },
        ),
        terms: fc.array(
          fc.record({
            from: fc.integer({ min: 0, max: n }),
            to: fc.integer({ min: 0, max: n }),
            weight: fc.integer({ min: 1, max: 3 }),
            offset: fc.integer({ min: -4, max: 4 }),
          }),
          { minLength: 1, maxLength: 4 },
        ),
      }),
    );
    fc.assert(
      fc.property(system, ({ n, point, edges: specs, terms }) => {
        const at = [0, ...point];
        const edges = specs
          .filter(({ from, to }) => from !== to)
          .map(({ from, to, slack }) => ({
            from,
            to,
            weight: at[to] - at[from] - slack,
          }));
        const variables = names(n);
        const relationGraph: RelationGraph = {
          variables,
          sizes: variables.map(() => 0),
          edges: edges.map((edge) => ({
            ...edge,
            source: { kind: "relation", id: "e", reverse: false },
          })),
        };
        const flow = optimiseArrows(relationGraph, terms, at);
        if (!flow) return;
        const cost = (p: bigint[]) =>
          terms.reduce(
            (sum, t) =>
              sum +
              BigInt(t.weight) *
                (p[t.to] - p[t.from] - BigInt(t.offset) < 0n
                  ? -(p[t.to] - p[t.from] - BigInt(t.offset))
                  : p[t.to] - p[t.from] - BigInt(t.offset)),
            0n,
          );
        const flowCost = cost(flow.positions.map(BigInt));
        const l1: L1Term[] = terms.map(({ from, to, weight, offset }) => ({
          cells: variables.map((_, i) =>
            i + 1 === to && i + 1 !== from
              ? ratio(1n)
              : i + 1 === from && i + 1 !== to
                ? ratio(-1n)
                : zero,
          ),
          offset: ratio(BigInt(offset)),
          weight: ratio(BigInt(weight)),
        }));
        const graph: MixedGraph = { variables, edges };
        const outcome = simplexMixed(graph, [], l1);
        expect(outcome.status).toBe("feasible");
        if (outcome.status !== "feasible") return;
        expect(checkMixedFeasible(graph, [], outcome.point)).toBe(true);
        // value <= flow cost, compared exactly: n/d <= c ⇔ n <= c·d.
        const { numerator, denominator } = outcome.value;
        expect(numerator <= flowCost * denominator).toBe(true);
      }),
      { numRuns: 300, seed: 7 },
    );
  });
});
