import { expect, it } from "vitest";
import fc from "fast-check";
import { projectMixedVariation } from "../../../src/layout/relations/mixed-variation.js";
import { checkMixedVariation } from "../../../src/layout/relations/check-mixed-variation.js";
import { zero } from "../../../src/layout/relations/rational.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

it("matches coordinate motion of a signed linear form on the nonnegative quadrant", () => {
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
          const moving = coefficient === 0 || a * b < 0;
          const proof = projectMixedVariation(
            graph,
            rows,
            [zero, zero],
            100,
            coordinate,
          );
          expect(proof !== null).toBe(moving);
          if (proof)
            expect(
              checkMixedVariation(
                graph,
                rows,
                [[zero, zero], proof],
                coordinate,
              ),
            ).toBe(true);
        }
      },
    ),
    { seed: 9418, numRuns: 500 },
  );
});
