import { expect, it } from "vitest";
import { solveMixedSystem } from "../../../src/layout/relations/mixed-system.js";
import { checkMixedSystem } from "../../../src/layout/relations/check-mixed-system.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const system: RelationSystem = {
  variables: [
    { id: "a", size: 0.001 },
    { id: "b", size: 0 },
  ],
  anchors: [{ id: "pin", variable: "a", position: 2 / 64 }],
  relations: [
    { id: "gap", from: "a", to: "b", kind: "minimum", gap: 0.001, size: "a" },
  ],
};
const at = (constant: number | bigint): LinearRelation[] => [
  { kind: "linear", terms: [{ variable: "b", coefficient: 1 }], constant },
];

it("combines rounded size and gap bounds with tick equalities", () => {
  const result = solveMixedSystem(system, at(4), 100)!;
  expect(result.status).toBe("determined");
  if (result.status === "determined")
    expect(result.point).toEqual([ratio(2n), ratio(4n)]);
  expect(checkMixedSystem(system, at(4), result)).toBe(true);
  expect(solveMixedSystem(system, at(3), 100)?.status).toBe("contradictory");
  expect(solveMixedSystem(system, [], 100)?.status).toBe("underdetermined");
});

it("keeps same-rank equalities and pins in the mixed system", () => {
  const equal: RelationSystem = {
    ...system,
    relations: [{ ...system.relations[0], kind: "equal" }],
  };
  const result = solveMixedSystem(equal, [], 100)!;
  expect(result.status).toBe("determined");
  if (result.status === "determined")
    expect(result.point).toEqual([ratio(2n), ratio(4n)]);
  expect(checkMixedSystem(equal, [], result)).toBe(true);
  expect(checkMixedSystem(system, [], result)).toBe(false);
  expect(solveMixedSystem(equal, at(5), 100)?.status).toBe("contradictory");
});

it("rejects proofs after source pins, sizes or extra rows change", () => {
  const result = solveMixedSystem(system, at(4), 100)!;
  expect(
    checkMixedSystem(
      { ...system, anchors: [{ ...system.anchors[0], position: 3 / 64 }] },
      at(4),
      result,
    ),
  ).toBe(false);
  expect(
    checkMixedSystem(
      {
        ...system,
        variables: [{ id: "a", size: 2 / 64 }, system.variables[1]],
      },
      at(4),
      result,
    ),
  ).toBe(false);
  expect(checkMixedSystem(system, at(5), result)).toBe(false);
  expect(checkMixedSystem(system, at(4), null!)).toBe(false);
});

it("retains fractional tick answers, big integers and budget exhaustion", () => {
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [{ variable: "b", coefficient: 2n }],
      constant: 9n,
    },
  ];
  const result = solveMixedSystem(system, rows, 100)!;
  expect(result.status).toBe("determined");
  if (result.status === "determined")
    expect(result.point).toEqual([ratio(2n), ratio(9n, 2n)]);
  expect(checkMixedSystem(system, rows, result)).toBe(true);
  expect(solveMixedSystem(system, rows, 0)).toBeNull();
  expect(() => solveMixedSystem(system, rows, -1)).toThrow(RangeError);
});

it("validates source systems rather than certifying malformed input", () => {
  const invalid = { ...system, anchors: [] };
  expect(() => solveMixedSystem(invalid, [], 100)).toThrow();
  expect(checkMixedSystem(invalid, [], {} as never)).toBe(false);
});
