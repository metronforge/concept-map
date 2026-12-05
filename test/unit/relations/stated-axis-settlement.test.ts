import { expect, test } from "vitest";
import fc from "fast-check";
import { solveAxis } from "../../../src/layout/relations/stated-axis.js";
import type { AxisSearch } from "../../../src/layout/relations/stated-axis.js";
import type {
  Box,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

const scene = fc.record({
  ticks: fc.integer({ min: -4096, max: 4096 }),
  exponent: fc.integer({ min: 8, max: 12 }),
});

// Catch omitted settlement, reversed subject priority, erased signed offset
// trials, and returning coordinates for the origin or an unreleased box.
// The later subject is held first. The other must move one tick less than
// a power of two to clear the box. The nearest tried offset is that power,
// rather than the compact boundary coordinate. No solver/model helper is used
// to compute that expected coordinate: a one-unit box occupies 64 ticks, so
// the initial displacement (power - 65) needs a correction of (power - 1).
test("settlement keeps the later subject fixed and moves only released boxes", () => {
  fc.assert(
    fc.property(scene, ({ ticks, exponent }) => {
      for (const axis of ["x", "y"] as const)
        for (const delta of [0, 2 ** exponent - 65, 65 - 2 ** exponent])
          for (const subjects of [
            ["a", "b"],
            ["b", "a"],
          ])
            for (const insertion of delta === 0
              ? [[], ["a", "b"], ["b", "a"]]
              : [
                  ["a", "b"],
                  ["b", "a"],
                ]) {
              const box = (coordinate: number, across: number): Box =>
                axis === "x"
                  ? [coordinate / 64, across, 1, 1]
                  : [across, coordinate / 64, 1, 1];
              const input: StatedInput = {
                boxes: {
                  a: box(ticks, 0),
                  b: box(ticks + delta, 2),
                  c: box(ticks + 640, 4),
                },
                direction: "down",
                lanes: [],
                sameRank: [],
                pins: [],
                rankGap: 0,
                crossGap: 0,
              };
              const from = delta < 0 ? "a" : "b";
              const to = delta < 0 ? "b" : "a";
              const search: AxisSearch = {
                accepted:
                  delta === 0
                    ? []
                    : [
                        {
                          kind: "relation",
                          node: to,
                          of: from,
                          side: axis === "x" ? "right" : "below",
                          gap: 0,
                          path: "order",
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
                  released: new Set(insertion),
                  deferred: new Set(),
                  authored:
                    delta === 0
                      ? []
                      : [
                          {
                            kind: "difference",
                            relation: {
                              id: "order#0",
                              from,
                              to,
                              size: from,
                              kind: "minimum",
                              gap: 0,
                            },
                            origin: {
                              path: "order",
                              axis,
                              role: "relation",
                              origin: "authored",
                              tier: "authored",
                              strength: "required",
                            },
                          },
                        ],
                },
              };
              const shift = Math.sign(delta) * 2 ** exponent;
              const a = ticks + (subjects[1] === "b" ? shift : 0);
              const b = ticks + delta - (subjects[1] === "a" ? shift : 0);
              expect(solveAxis(search)).toEqual({
                status: "placed",
                positions: new Map(
                  insertion.length === 0
                    ? []
                    : [
                        ["a", a / 64],
                        ["b", b / 64],
                      ],
                ),
              });
              expect(search.options.released).toEqual(new Set(insertion));
              expect(search.options.deferred).toEqual(new Set());
            }
    }),
    { numRuns: 30 },
  );
});
