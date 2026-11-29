import { expect, it } from "vitest";
import {
  solveWithDifferences,
  substituteDeterminedLinear,
} from "../../../src/layout/relations/linear-differences.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";

it("substitutes only coordinates fixed by the difference system", () => {
  const system: RelationSystem = {
    variables: [
      { id: "a", size: 0 },
      { id: "b", size: 0 },
      { id: "c", size: 0 },
    ],
    anchors: [{ id: "pin-a", variable: "a", position: 2 / 64 }],
    relations: [
      { id: "fixed-b", from: "a", to: "b", kind: "equal", gap: 3 / 64 },
      { id: "free-c", from: "b", to: "c", kind: "minimum", gap: 1 / 64 },
    ],
  };
  expect(
    substituteDeterminedLinear(system, [
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 2 },
          { variable: "b", coefficient: -1 },
          { variable: "c", coefficient: 3 },
        ],
        constant: 10,
      },
    ]),
  ).toEqual({
    fixed: { a: 2, b: 5 },
    variables: ["c"],
    relations: [
      {
        kind: "linear",
        terms: [{ variable: "c", coefficient: 3 }],
        constant: 11,
      },
    ],
  });
});

it("keeps an equality involving a free difference coordinate underdetermined", () => {
  const system: RelationSystem = {
    variables: [
      { id: "a", size: 0 },
      { id: "b", size: 0 },
    ],
    anchors: [{ id: "pin-a", variable: "a", position: 2 / 64 }],
    relations: [{ id: "gap", from: "a", to: "b", kind: "minimum", gap: 0 }],
  };
  const result = solveWithDifferences(system, [
    {
      kind: "linear",
      terms: [{ variable: "b", coefficient: 1 }],
      constant: 5,
    },
  ]);
  expect(result?.status).toBe("underdetermined");
  expect(result?.certificate).toEqual({
    status: "determined",
    values: [{ numerator: 5n, denominator: 1n }],
  });
});

it("checks fixed equalities and exposes their contradiction", () => {
  const system: RelationSystem = {
    variables: [{ id: "a", size: 0 }],
    anchors: [{ id: "pin-a", variable: "a", position: 2 / 64 }],
    relations: [],
  };
  const equality = (constant: number) => [
    {
      kind: "linear" as const,
      terms: [{ variable: "a", coefficient: 2 }],
      constant,
    },
  ];
  expect(solveWithDifferences(system, equality(4))?.status).toBe("determined");
  expect(solveWithDifferences(system, equality(5))?.status).toBe(
    "contradictory",
  );
});
