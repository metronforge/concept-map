import { expect, it } from "vitest";
import fc from "fast-check";
import { projectMixedFeasible } from "../../../src/layout/relations/mixed-feasible.js";
import { checkMixedFeasible } from "../../../src/layout/relations/check-mixed-feasible.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

it("agrees with the exact range of a linear form over a two-variable box", () => {
  fc.assert(
    fc.property(
      fc.tuple(
        fc.integer({ min: -10, max: 10 }),
        fc.integer({ min: 0, max: 10 }),
      ),
      fc.tuple(
        fc.integer({ min: -10, max: 10 }),
        fc.integer({ min: 0, max: 10 }),
      ),
      fc.integer({ min: -5, max: 5 }),
      fc.integer({ min: -5, max: 5 }),
      fc.integer({ min: -150, max: 150 }),
      ([a, widthA], [b, widthB], x, y, constant) => {
        const graph = {
          variables: ["a", "b"],
          edges: [
            { from: 0, to: 1, weight: a },
            { from: 1, to: 0, weight: -a - widthA },
            { from: 0, to: 2, weight: b },
            { from: 2, to: 0, weight: -b - widthB },
          ],
        };
        const rows: LinearRelation[] = [
          {
            kind: "linear",
            constant,
            terms: [
              { variable: "a", coefficient: x },
              { variable: "b", coefficient: y },
            ],
          },
        ];
        const lower =
          Math.min(x * a, x * (a + widthA)) + Math.min(y * b, y * (b + widthB));
        const upper =
          Math.max(x * a, x * (a + widthA)) + Math.max(y * b, y * (b + widthB));
        const impossible = constant < lower || constant > upper;
        const proof = projectMixedFeasible(graph, rows, 1000);
        expect(proof !== null).toBe(!impossible);
        if (proof) expect(checkMixedFeasible(graph, rows, proof)).toBe(true);
      },
    ),
    { seed: 9416, numRuns: 500 },
  );
});
