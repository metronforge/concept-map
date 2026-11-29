import { expect, it } from "vitest";
import { substituteDeterminedLinear } from "../../../src/layout/relations/linear-differences.js";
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
