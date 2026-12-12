import { expect, it } from "vitest";
import fc from "fast-check";
import {
  createPlacementState,
  insertGroup,
  type PlacementRow,
} from "../../../../src/layout/math/placement-state.js";
import { solve } from "../../../../src/layout/math/placement-solve.js";
import { differenceContradicts } from "../../../../src/layout/math/difference-check.js";

const coordinates = ["a", "b", "c", "d", "e"];

function simplexContradicts(rows: readonly PlacementRow[]): boolean {
  const step = insertGroup(createPlacementState(coordinates), {
    id: "check",
    strength: "required",
    rows,
  });
  return (
    step.kind === "contradiction" || solve(step.state).kind === "contradiction"
  );
}

const coordinate = fc.constantFrom(...coordinates);
const scale = fc.constantFrom(1n, 2n, 3n);
const difference = fc
  .record({
    relation: fc.constantFrom("ge", "ge", "eq"),
    pair: fc.uniqueArray(coordinate, { minLength: 1, maxLength: 2 }),
    k: scale,
    sign: fc.constantFrom(1n, -1n),
    bound: fc.bigInt({ min: -9n, max: 9n }),
  })
  .map(
    ({ relation, pair, k, sign, bound }) =>
      ({
        relation,
        terms: pair.map((c, i) => [c, i === 0 ? sign * k : -sign * k]),
        bound,
      }) as Omit<PlacementRow, "id">,
  );

it("answers like the exact simplex on difference rows", () => {
  fc.assert(
    fc.property(
      fc.array(difference, { minLength: 1, maxLength: 14 }),
      (drawn) => {
        const rows = drawn.map((r, i) => ({ ...r, id: `r${i}` }));
        expect(differenceContradicts(rows)).toBe(simplexContradicts(rows));
      },
    ),
    { numRuns: 400 },
  );
});

it("leaves rows with other coefficients to the simplex", () => {
  const rows: PlacementRow[] = [
    {
      id: "r",
      relation: "ge",
      terms: [
        ["a", 1n],
        ["b", -2n],
      ],
      bound: 0n,
    },
  ];
  expect(differenceContradicts(rows)).toBeUndefined();
  expect(
    differenceContradicts([
      {
        id: "r",
        relation: "eq",
        terms: [
          ["a", 1n],
          ["b", 1n],
          ["c", -2n],
        ],
        bound: 0n,
      },
    ]),
  ).toBeUndefined();
});

it("reads rows without coordinates as constants", () => {
  expect(
    differenceContradicts([{ id: "r", relation: "ge", terms: [], bound: 1n }]),
  ).toBe(true);
  expect(
    differenceContradicts([{ id: "r", relation: "eq", terms: [], bound: 0n }]),
  ).toBe(false);
});
