import { expect, test } from "vitest";
import fc from "fast-check";
import { LayoutHints } from "../../../src/schema/hints";

const parse = (fields: Record<string, unknown>) =>
  LayoutHints.safeParse({
    hints: [{ kind: "between", node: "a", of: ["b", "c"], ...fields }],
  });
const fraction = fc
  .integer({ min: 2, max: 64 })
  .chain((n) => fc.integer({ min: 1, max: n - 1 }).map((k) => [k, n]));

test("between fractions accept interior integers and reject each boundary violation", () => {
  fc.assert(
    fc.property(fraction, ([k, n]) => {
      // Single-condition pair: k < n is true at [k, n], false at [n, n].
      for (const at of [
        [k, n],
        [1, 2],
        [1, 64],
        [63, 64],
      ]) {
        const result = parse({ at });
        expect(result.success, JSON.stringify(at)).toBe(true);
        if (result.success) expect(result.data?.hints[0]).toMatchObject({ at });
      }
      for (const at of [
        [n, n],
        [n + k, n],
        [0, n],
        [-k, n],
        [k - 0.5, n],
        [1, 1],
        [k, 65],
        [k, n + 0.5],
      ]) {
        expect(parse({ at }).success, JSON.stringify(at)).toBe(false);
      }
    }),
  );
});

test("between axes accept exactly the nonempty lists without repeated axes", () => {
  fc.assert(
    fc.property(
      fc.constantFrom("x", "y"),
      fc.array(fc.constantFrom("x", "y"), { maxLength: 6 }),
      (axis, generated) => {
        const other = axis === "x" ? "y" : "x";
        // Single-condition pair: uniqueness is true for [axis, other],
        // false for [axis, axis]; both have an otherwise valid length.
        for (const axes of [
          [],
          [axis],
          [axis, other],
          [other, axis],
          [axis, axis],
          [axis, other, axis],
          generated,
        ]) {
          // Enumerate the four legal lists, independently of the Set refinement.
          const expected = ["x", "y", "x,y", "y,x"].includes(axes.join(","));
          const result = parse({ axes });
          expect(result.success, JSON.stringify(axes)).toBe(expected);
          if (result.success)
            expect(result.data?.hints[0]).toMatchObject({ axes });
        }
      },
    ),
  );
});
