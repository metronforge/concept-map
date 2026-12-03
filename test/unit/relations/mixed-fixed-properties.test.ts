import { expect, it } from "vitest";
import fc from "fast-check";
import { projectMixedFixed } from "../../../src/layout/relations/mixed-fixed.js";
import { checkMixedFixed } from "../../../src/layout/relations/check-mixed-fixed.js";
import { zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

it("matches fixedness of a signed linear form on the nonnegative quadrant", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -5, max: 5 }),
      fc.integer({ min: -5, max: 5 }),
      (a, b) => {
        const graph = {
          variables: ["a", "b"],
          edges: [
            { from: 0, to: 1, weight: 0 },
            { from: 0, to: 2, weight: 0 },
          ],
        };
        const rows: LinearRelation[] = [
          {
            kind: "linear",
            constant: 0,
            terms: [
              { variable: "a", coefficient: a },
              { variable: "b", coefficient: b },
            ],
          },
        ];
        // Same-sign nonzero coefficients force their variables to zero;
        // opposite signs allow a ray. A zero coefficient leaves its variable free.
        for (const [coordinate, coefficient] of [a, b].entries()) {
          const fixed = coefficient !== 0 && a * b >= 0;
          const proof = projectMixedFixed(
            graph,
            rows,
            [zero, zero],
            coordinate,
            100,
          );
          expect(proof !== null).toBe(fixed);
          if (proof)
            expect(
              checkMixedFixed(graph, rows, [zero, zero], coordinate, proof),
            ).toBe(true);
        }
      },
    ),
    { seed: 9417, numRuns: 500 },
  );
});
