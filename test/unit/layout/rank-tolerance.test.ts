import { expect, test } from "vitest";
import fc from "fast-check";
import { check } from "../../../src/layout/index.js";
import { checkHints } from "../../../src/layout/stages/hints.js";
import { drawing } from "./same-rank-fixture.js";

for (const direction of ["down", "right"] as const) {
  const rank = direction === "down" ? 1 : 0;
  for (const kind of ["sameRank", "pin"] as const) {
    function sample(offset: number) {
      const map = drawing(direction, "required");
      if (kind === "pin")
        map.layout = {
          hints: [
            {
              kind: "pin",
              node: "a",
              at: direction === "down" ? [35, 25] : [25, 35],
            },
            {
              kind: "pin",
              node: "b",
              at: direction === "down" ? [135, 25] : [25, 135],
            },
          ],
        };
      map.nodes.b.box[rank] += offset;
      return map;
    }

    test.each([
      [0, true],
      [-0.004, true],
      [0.004, true],
      [-1 / 128, true],
      [1 / 128, true],
      [-0.008, false],
      [0.008, false],
    ] as const)(`${direction} ${kind}: offset %s holds %s`, (offset, holds) => {
      const map = sample(offset);
      expect(
        check(map, map)
          .constraints.filter((c) => c.kind === kind)
          .map((c) => c.holds),
      ).toEqual(
        kind === "pin" ? [holds ? null : false, holds ? null : false] : [holds],
      );
    });

    test(`${direction} ${kind}: generated offsets straddle both tolerance boundaries`, () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 31 }),
          fc.constantFrom(-1, 1),
          (step, sign) => {
            // Exact binary fractions bracket the boundary without rounding ambiguity.
            const inside = sample(sign * (1 / 128 - step / 8192));
            const outside = sample(sign * (1 / 128 + step / 8192));
            expect(
              checkHints(inside, inside).every((c) => c.holds !== false),
            ).toBe(true);
            expect(
              checkHints(outside, outside).every((c) => c.holds === false),
            ).toBe(true);
          },
        ),
        { numRuns: 100, seed: 173 },
      );
    });

    test(`${direction} ${kind}: a missing box fails even with aligned remaining boxes`, () => {
      const map = sample(0);
      const resolved = structuredClone(map);
      delete resolved.nodes.b;
      expect(checkHints(map, resolved).every((c) => c.holds === false)).toBe(
        true,
      );
    });
  }
}
