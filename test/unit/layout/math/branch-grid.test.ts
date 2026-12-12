import { expect, it } from "vitest";
import fc from "fast-check";
import { branchGrid } from "../../../../src/layout/math/branch-grid.js";
import { integerLattice } from "../../../../src/layout/math/integer-lattice.js";
import type { PlacementRow } from "../../../../src/layout/math/placement-state.js";

const coordinates = ["x", "y"];

function nearest(a: bigint, b: bigint, c: bigint, low: bigint) {
  // a·x − b·y = c with x, y ≥ low, nearest the origin in L1, by enumeration.
  let best: [bigint, bigint] | undefined;
  for (let x = low; x <= 60n; x++)
    for (let y = low; y <= 60n; y++)
      if (a * x - b * y === c) {
        const cost = (x < 0n ? -x : x) + (y < 0n ? -y : y);
        const old = best
          ? (best[0] < 0n ? -best[0] : best[0]) +
            (best[1] < 0n ? -best[1] : best[1])
          : undefined;
        if (old === undefined || cost < old) best = [x, y];
      }
  return best;
}

it("finds the whole-tick point nearest the targets that enumeration finds", () => {
  fc.assert(
    fc.property(
      fc.bigInt({ min: 2n, max: 9n }),
      fc.bigInt({ min: 2n, max: 9n }),
      fc.bigInt({ min: -20n, max: 20n }),
      fc.bigInt({ min: -3n, max: 3n }),
      (a, b, c, low) => {
        const rows: PlacementRow[] = [
          {
            id: "eq",
            relation: "eq",
            terms: [
              ["x", a],
              ["y", -b],
            ],
            bound: c,
          },
          { id: "x", relation: "ge", terms: [["x", 1n]], bound: low },
          { id: "y", relation: "ge", terms: [["y", 1n]], bound: low },
        ];
        const lattice = integerLattice(coordinates, [
          {
            kind: "linear",
            terms: [
              { variable: "x", coefficient: Number(a) },
              { variable: "y", coefficient: Number(-b) },
            ],
            constant: Number(c),
          },
        ]);
        const expected = nearest(a, b, c, low);
        if (lattice.status !== "feasible") {
          expect(expected).toBeUndefined();
          return;
        }
        const found = branchGrid(
          coordinates,
          rows,
          lattice,
          [
            { coordinate: "x", target: 0n, weight: 1n },
            { coordinate: "y", target: 0n, weight: 1n },
          ],
          [],
        );
        expect(found).toBeDefined();
        const [x, y] = found!.map((v) => v.numerator);
        expect(found!.every((v) => v.denominator === 1n)).toBe(true);
        expect(a * x! - b * y!).toBe(c);
        const cost = (v: bigint) => (v < 0n ? -v : v);
        expect(cost(x!) + cost(y!)).toBe(
          cost(expected![0]) + cost(expected![1]),
        );
      },
    ),
    { numRuns: 200 },
  );
});
