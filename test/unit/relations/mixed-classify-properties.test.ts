import { expect, it } from "vitest";
import fc from "fast-check";
import { classifyMixed } from "../../../src/layout/relations/mixed-classify.js";
import { checkMixedResult } from "../../../src/layout/relations/check-mixed-result.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

it("classifies positive weighted sums on translated nonnegative quadrants", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -10, max: 10 }),
      fc.integer({ min: -10, max: 10 }),
      fc.integer({ min: 1, max: 9 }),
      fc.integer({ min: 1, max: 9 }),
      fc.integer({ min: -1, max: 1 }),
      (a, b, ca, cb, slack) => {
        const graph = {
          variables: ["a", "b"],
          edges: [
            { from: 0, to: 1, weight: a },
            { from: 0, to: 2, weight: b },
          ],
        };
        const rows: LinearRelation[] = [
          {
            kind: "linear",
            constant: ca * a + cb * b + slack,
            terms: [
              { variable: "a", coefficient: ca },
              { variable: "b", coefficient: cb },
            ],
          },
        ];
        // A negative slack is impossible, zero forces both lower endpoints,
        // and a positive slack permits a segment between distinct endpoints.
        const expected =
          slack < 0
            ? "contradictory"
            : slack === 0
              ? "determined"
              : "underdetermined";
        const result = classifyMixed(graph, rows, 100)!;
        expect(result?.status).toBe(expected);
        expect(checkMixedResult(graph, rows, result)).toBe(true);
      },
    ),
    { seed: 9419, numRuns: 500 },
  );
});
