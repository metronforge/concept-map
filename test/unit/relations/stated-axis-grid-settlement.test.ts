import { expect, test } from "vitest";
import fc from "fast-check";
import { solveAxis } from "../../../src/layout/relations/stated-axis.js";
import type {
  Box,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";
import type { AxisSearch } from "../../../src/layout/relations/stated-axis.js";

// Holding b at an odd tick makes its midpoint with pinned c off-grid.
// b's +1 trial restores the grid; holding a at its old position then
// contradicts that midpoint until a's +1 trial. This separates the null,
// contradictory and feasible results in the settlement acceptance guard.
test("settlement skips off-grid and contradictory trials before keeping a checked midpoint", () => {
  fc.assert(
    fc.property(fc.integer({ min: -4096, max: 4096 }), (ticks) => {
      for (const axis of ["x", "y"] as const)
        for (const subjects of [
          ["a", "b"],
          ["b", "a"],
        ]) {
          const box = (coordinate: number, across: number): Box =>
            axis === "x"
              ? [coordinate / 64, across, 1, 1]
              : [across, coordinate / 64, 1, 1];
          const input: StatedInput = {
            boxes: { a: box(ticks, 0), b: box(ticks + 1, 2), c: box(ticks, 4) },
            direction: "down",
            lanes: [],
            sameRank: [],
            pins: [
              {
                node: "c",
                path: "pin-c",
                at:
                  axis === "x"
                    ? [(ticks + 32) / 64, 4.5]
                    : [4.5, (ticks + 32) / 64],
              },
            ],
            rankGap: 0,
            crossGap: 0,
          };
          const search: AxisSearch = {
            accepted: [
              {
                kind: "between",
                node: "a",
                of: ["b", "c"],
                at: [1, 2],
                axes: [axis],
                path: "middle",
                strength: "required",
                origin: "stated",
              },
            ],
            subjects,
            deferrable: false,
            options: {
              input,
              boxes: input.boxes,
              axis,
              engine: true,
              released: new Set(["a", "b"]),
              deferred: new Set(),
              authored: [
                {
                  kind: "linear",
                  id: "middle#0",
                  row: {
                    kind: "linear",
                    terms: [
                      { variable: "a", coefficient: 4 },
                      { variable: "b", coefficient: -2 },
                      { variable: "c", coefficient: -2 },
                    ],
                    constant: 0,
                  },
                  origin: {
                    path: "middle",
                    axis,
                    role: "between",
                    origin: "authored",
                    tier: "authored",
                    strength: "required",
                  },
                },
              ],
            },
          };
          // 2a = b + c; c remains at ticks. Later-subject priority either
          // preserves a and moves b back one tick, or moves b forward one
          // tick and a forward one tick. No production helper derives this.
          const step = subjects[1] === "b" ? 1 : 0;
          expect(solveAxis(search)).toEqual({
            status: "placed",
            positions: new Map([
              ["a", (ticks + step) / 64],
              ["b", (ticks + 2 * step) / 64],
            ]),
          });
          expect(search.options.released).toEqual(new Set(["a", "b"]));
          expect(search.options.deferred).toEqual(new Set());
        }
    }),
    { numRuns: 30 },
  );
});
