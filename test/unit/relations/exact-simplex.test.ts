import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { simplexMixed } from "../../../src/layout/relations/affine-simplex.js";
import { solveLp } from "../../../src/layout/relations/exact-simplex.js";
import { projectMixedFeasible } from "../../../src/layout/relations/mixed-feasible.js";
import { projectMixedContradiction } from "../../../src/layout/relations/mixed-contradiction.js";
import { checkMixedFeasible } from "../../../src/layout/relations/check-mixed-feasible.js";
import { checkMixedContradiction } from "../../../src/layout/relations/check-mixed-contradiction.js";
import { ratio, zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";
import {
  qualifyL1,
  sourceMember,
  sourceScore,
} from "./objective-correspondence.js";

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

  it("certifies graph and affine equality on 300 seeded difference systems", () => {
    let generated = 0;
    let qualified = 0;
    const unsupported: string[] = [];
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
        generated++;
        const result = qualifyL1(at, edges, terms);
        if (result.kind === "unsupported") unsupported.push(result.reason);
        else qualified++;
      }),
      { numRuns: 300, seed: 7 },
    );
    expect(generated).toBe(300);
    expect(qualified).toBe(300);
    expect(unsupported).toEqual([]);
  });

  it("qualifies weighted, tied and zero-weight L1 cases against known optima", () => {
    const edges = [
      { from: 0, to: 1, weight: 0 },
      { from: 1, to: 0, weight: -4 },
      { from: 0, to: 2, weight: 0 },
      { from: 2, to: 0, weight: -4 },
      { from: 1, to: 2, weight: 1 },
    ];
    const weighted = [
      { from: 0, to: 1, weight: 2, offset: 3 },
      { from: 0, to: 2, weight: 1, offset: 1 },
    ];
    // y >= x+1 and y <= 4 give x <= 3. Then
    // 2|x−3|+|y−1| = 2(3−x)+y−1 >= 6−x >= 3.
    for (const terms of [
      weighted,
      [...weighted, { from: 1, to: 2, weight: 0, offset: -7 }],
    ]) {
      expect(qualifyL1([0, 0, 1], edges, terms)).toMatchObject({
        kind: "qualified",
        bound: ratio(3n),
        graphPoint: [zero, ratio(3n), ratio(4n)],
        affinePoint: [zero, ratio(3n), ratio(4n)],
      });
    }
    expect(qualifyL1([0, 0, 1], edges, weighted, 4)).toMatchObject({
      kind: "qualified",
      bound: ratio(7n),
    });
    const box = edges.slice(0, 2);
    const tied = [
      { from: 0, to: 1, weight: 1, offset: 1 },
      { from: 0, to: 1, weight: 1, offset: 3 },
    ];
    expect(qualifyL1([0, 4], box, tied)).toMatchObject({
      kind: "qualified",
      bound: ratio(2n),
    });
    for (const position of [1n, 3n]) {
      const point = [zero, ratio(position)];
      expect(sourceMember(point, box)).toBe(true);
      expect(sourceScore(point, tied)).toEqual(ratio(2n));
    }
  });
});
