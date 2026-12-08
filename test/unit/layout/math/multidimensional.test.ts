import { expect, test } from "vitest";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";
import { atom, inModel, inScope, r } from "./denotation.js";

const affine = (
  id: string,
  coefficients: ReturnType<typeof r>[],
  bound: ReturnType<typeof r>,
  relation: "eq" | "le",
) => ({
  id,
  origin: `source:${id}`,
  row: { coefficients, bound, relation },
});

const coordinates = ["x", "y", "z"].map((id) => ({ id, unit: "u" }));

test("permutation, valid row scaling, group order, and redundancy preserve Q² denotation", () => {
  const [x, y] = coordinates;
  const baseRows = [
    affine("a", [r(3n, 2n), r(-2n)], r(1n, 2n), "le"),
    affine("b", [r(2n), r(1n, 2n)], r(1n), "eq"),
    affine("c", [r(-1n), r(3n)], r(2n), "le"),
  ];
  const groups = [
    {
      id: "alternatives",
      formula: { kind: "or", children: [atom("a"), atom("b")] },
    },
    { id: "bound", formula: atom("c") },
  ];
  const create = (
    axes: typeof coordinates,
    occurrences: typeof baseRows,
    active: Record<string, unknown>[],
  ) =>
    createModel({
      revisionLabel: "same description",
      measurement: "m",
      space: coordinateSpace({
        id: "plane",
        frame: "origin",
        coordinates: axes,
      }),
      occurrences,
      groups: active,
    });
  const base = create([x, y], baseRows, groups);
  // The transformed rows are written independently in (y,x) order.
  const transformed = create(
    [y, x],
    [
      affine("a", [r(-6n), r(9n, 2n)], r(3n, 2n), "le"),
      affine("b", [r(-1n), r(-4n)], r(-2n), "eq"),
      affine("c", [r(3n), r(-1n)], r(2n), "le"),
      affine("redundant", [r(6n), r(-2n)], r(4n), "le"),
    ],
    [
      { id: "duplicate bound", formula: atom("redundant") },
      ...groups.toReversed(),
    ],
  );

  // Substitute x=i/2 and y=j/2, then clear denominators independently.
  for (let i = -4n; i <= 4n; i++) {
    for (let j = -4n; j <= 4n; j++) {
      const expected =
        (3n * i - 4n * j <= 2n || 4n * i + j === 4n) && -i + 3n * j <= 4n;
      expect(inModel(base, [r(i, 2n), r(j, 2n)])).toBe(expected);
      expect(inModel(transformed, [r(j, 2n), r(i, 2n)])).toBe(expected);
    }
  }
  expect(base.ledger.occurrences).toHaveLength(3);
  expect(transformed.ledger.occurrences).toHaveLength(4);
  expect(transformed.ledger.occurrences[0].namespace).not.toBe(
    base.ledger.occurrences[0].namespace,
  );
});

test("Q³ branch and selection constrain different coordinates while grid restricts the result", () => {
  const space = coordinateSpace({ id: "volume", frame: "origin", coordinates });
  const base = createModel({
    revisionLabel: "r",
    measurement: "m",
    space,
    occurrences: [
      affine("a", [r(1n), r(2n), r(-1n, 2n)], r(0n), "eq"),
      affine("b", [r(-2n), r(1n), r(3n)], r(1n), "le"),
    ],
    groups: [
      { id: "or", formula: { kind: "or", children: [atom("a"), atom("b")] } },
    ],
  });
  const restrict = (
    coefficients: ReturnType<typeof r>[],
    bound: ReturnType<typeof r>,
  ) => ({
    occurrences: [affine("local", coefficients, bound, "eq")],
    formula: atom("local"),
  });
  const branch = restrict([r(1n), r(0n), r(0n)], r(1n, 2n));
  const selection = restrict([r(0n), r(1n), r(0n)], r(1n));
  const scope = (step?: ReturnType<typeof r>) =>
    createScope(
      base,
      originalDomain(
        space,
        step ? { kind: "grid", step } : { kind: "rational" },
      ),
      branch,
      selection,
    );
  const rational = scope();
  const integral = scope(r(1n));
  const halfGrid = scope(r(1n, 2n));

  // With x=1/2 and y=1, the OR becomes z=5 or 3z<=1.
  for (const [z, expected] of [
    [r(0n), true],
    [r(1n), false],
    [r(5n), true],
  ] as const) {
    const point = [r(1n, 2n), r(1n), z];
    expect(inScope(rational, point)).toBe(expected);
    expect(inScope(integral, point)).toBe(false);
    expect(inScope(halfGrid, point)).toBe(expected);
  }
  for (const point of [
    [r(1n), r(1n), r(0n)],
    [r(1n, 2n), r(0n), r(0n)],
  ]) {
    expect(inModel(base, point)).toBe(true);
    expect(inScope(rational, point)).toBe(false);
  }
});
