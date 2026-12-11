import { expect, it } from "vitest";
import fc from "fast-check";
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
  type PlacementState,
} from "../../../../src/layout/math/placement-state.js";
import { solve } from "../../../../src/layout/math/placement-solve.js";
import {
  quantize,
  satisfies,
} from "../../../../src/layout/math/placement-grid.js";
import {
  add,
  multiply,
  ratio,
  zero,
} from "../../../../src/layout/math/rational.js";

const eq = (
  id: string,
  terms: [string, bigint][],
  bound: bigint,
): PlacementRow => ({ id, relation: "eq", terms, bound });
const ge = (
  id: string,
  terms: [string, bigint][],
  bound: bigint,
): PlacementRow => ({ id, relation: "ge", terms, bound });

function build(groups: PlacementRow[][], coordinates = ["a", "b", "c"]) {
  let state: PlacementState = createPlacementState(coordinates);
  for (const [i, rows] of groups.entries()) {
    const step = insertGroup(state, {
      id: `g${i}`,
      strength: "required",
      rows,
    });
    if (step.kind !== "accepted") return step;
    state = step.state;
  }
  return { kind: "accepted" as const, state };
}

/** Independent check: the weighted rows add up to 0 = nonzero or 0 >= positive. */
function contradicts(rows: PlacementRow[], explanation: Explanation) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const sums = new Map<string, ReturnType<typeof ratio>>();
  let bound = zero;
  let inequality = false;
  for (const { row: id, weight } of explanation) {
    const row = byId.get(id)!;
    if (row.relation === "ge") {
      if (weight.numerator < 0n) return false;
      inequality = true;
    }
    for (const [c, w] of row.terms)
      sums.set(c, add(sums.get(c) ?? zero, multiply(weight, ratio(w))));
    bound = add(bound, multiply(weight, ratio(row.bound)));
  }
  if ([...sums.values()].some((v) => v.numerator !== 0n)) return false;
  return inequality ? bound.numerator > 0n : bound.numerator !== 0n;
}

it("places equalities and reports what each row added", () => {
  const rows = [
    eq("pin", [["a", 1n]], 0n),
    eq(
      "gap",
      [
        ["b", 1n],
        ["a", -1n],
      ],
      64n,
    ),
    eq(
      "again",
      [
        ["b", 2n],
        ["a", -2n],
      ],
      128n,
    ),
  ];
  const step = insertGroup(createPlacementState(["a", "b"]), {
    id: "g",
    strength: "required",
    rows,
  });
  expect(step.kind).toBe("accepted");
  if (step.kind !== "accepted") return;
  expect(step.statuses).toEqual(["new", "new", "redundant"]);
  const solution = solve(step.state);
  expect(solution.kind).toBe("point");
  if (solution.kind === "point")
    expect(quantize(solution.point)).toEqual([0n, 64n]);
});

it("explains contradicting equalities with the original rows", () => {
  const rows = [
    eq(
      "ab",
      [
        ["b", 1n],
        ["a", -1n],
      ],
      10n,
    ),
    eq(
      "bc",
      [
        ["c", 1n],
        ["b", -1n],
      ],
      10n,
    ),
    eq(
      "ac",
      [
        ["c", 1n],
        ["a", -1n],
      ],
      25n,
    ),
  ];
  const step = build([rows.slice(0, 2), rows.slice(2)]);
  expect(step.kind).toBe("contradiction");
  if (step.kind === "contradiction")
    expect(contradicts(rows, step.explanation)).toBe(true);
});

it("explains contradicting inequalities through the equalities", () => {
  const rows = [
    eq(
      "same",
      [
        ["a", 1n],
        ["c", -1n],
      ],
      0n,
    ),
    ge(
      "right",
      [
        ["b", 1n],
        ["a", -1n],
      ],
      10n,
    ),
    ge(
      "left",
      [
        ["c", 1n],
        ["b", -1n],
      ],
      0n,
    ),
  ];
  const step = build([rows]);
  expect(step.kind).toBe("accepted");
  if (step.kind !== "accepted") return;
  const solution = solve(step.state);
  expect(solution.kind).toBe("contradiction");
  if (solution.kind === "contradiction")
    expect(contradicts(rows, solution.explanation)).toBe(true);
});

it("pulls free coordinates to their targets within the rows", () => {
  const step = build([[ge("floor", [["a", 1n]], 5n)]], ["a"]);
  if (step.kind !== "accepted") throw new Error("rejected");
  for (const [target, expected] of [
    [2n, 5n],
    [9n, 9n],
  ] as const) {
    const solution = solve(step.state, [
      { coordinate: "a", target, weight: 1n },
    ]);
    expect(solution.kind === "point" && quantize(solution.point)).toEqual([
      expected,
    ]);
  }
});

it("rounds halves up and keeps whole ticks", () => {
  expect(
    quantize([ratio(1n, 2n), ratio(-1n, 2n), ratio(-3n, 2n), ratio(7n)]),
  ).toEqual([1n, 0n, -1n, 7n]);
});

it("finds a point of the rows or an explanation that checks", () => {
  const row = fc
    .record({
      relation: fc.constantFrom("eq" as const, "ge" as const),
      from: fc.constantFrom("a", "b", "c"),
      to: fc.constantFrom("a", "b", "c"),
      gap: fc.bigInt({ min: -40n, max: 40n }),
    })
    .filter(({ from, to }) => from !== to);
  fc.assert(
    fc.property(fc.array(row, { minLength: 1, maxLength: 7 }), (specs) => {
      const rows = specs.map(({ relation, from, to, gap }, i) =>
        (relation === "eq" ? eq : ge)(
          `r${i}`,
          [
            [to, 1n],
            [from, -1n],
          ],
          gap,
        ),
      );
      const step = build(rows.map((r) => [r]));
      if (step.kind === "contradiction")
        return contradicts(rows, step.explanation);
      const solution = solve(step.state, [
        { coordinate: "a", target: 0n, weight: 1n },
      ]);
      if (solution.kind === "contradiction")
        return contradicts(rows, solution.explanation);
      return satisfies(step.state, quantize(solution.point));
    }),
  );
});
