import { expect, it } from "vitest";
import { solveMixedGridSystem } from "../../../src/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem } from "../../../src/layout/relations/check-mixed-grid-system.js";
import { solveMixedSystem } from "../../../src/layout/relations/mixed-system.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const system: RelationSystem = {
  variables: ["origin", "a", "b"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: [],
};
const row = (a: number, b: number, constant: number): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});

it("proves grid contradiction for checked fractional rational singletons", () => {
  // Dropping the singleton branch loses eight exact grid infeasibility proofs.
  for (const divisor of [2, 3, 4, 5, 7, 11, 13, 17]) {
    const rows = [row(divisor, 0, 1), row(0, 1, 0)];
    const result = solveMixedGridSystem(system, rows, 100, 0);
    expect(result?.status).toBe("contradictory");
    expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
    expect(solveMixedGridSystem(system, rows, 0, 0)).toBeNull();
  }
});

it("rejects missing uniqueness, changed rows and integral singleton proofs", () => {
  // Trusting a feasible fractional point or its alleged fixedness is unsound.
  const rows = [row(2, 0, 1), row(0, 1, 0)];
  const result = solveMixedGridSystem(system, rows, 100, 0)!;
  if (result.status !== "contradictory" || !("singleton" in result))
    throw new Error("Expected fractional singleton");
  expect(
    checkMixedGridSystem(system, rows, {
      ...result,
      singleton: { ...result.singleton, fixed: [] },
    }),
  ).toBe(false);
  expect(checkMixedGridSystem(system, [row(2, 0, 2), rows[1]], result)).toBe(
    false,
  );
  expect(checkMixedGridSystem(system, [rows[0]], result)).toBe(false);
  const integralRows = [row(1, 0, 1), rows[1]];
  const integral = solveMixedSystem(system, integralRows, 100)!;
  expect(
    checkMixedGridSystem(system, integralRows, {
      status: "contradictory",
      singleton: integral,
    } as never),
  ).toBe(false);
  const moving = solveMixedSystem(system, [rows[0]], 100)!;
  expect(
    checkMixedGridSystem(system, [rows[0]], {
      status: "contradictory",
      singleton: moving,
    } as never),
  ).toBe(false);
  expect(
    checkMixedGridSystem(system, rows, {
      status: "contradictory",
      singleton: null,
    } as never),
  ).toBe(false);
});

it("agrees with direct divisibility for 64 signed singleton controls", () => {
  // Ignoring signs or mistaking integral singletons for conflicts fails.
  for (const divisor of [-4, -3, -2, -1, 1, 2, 3, 4])
    for (const constant of [-4, -3, -2, -1, 0, 1, 2, 3]) {
      const rows = [row(divisor, 0, constant), row(0, 1, 0)];
      const result = solveMixedGridSystem(system, rows, 100, 0)!;
      expect(result.status).toBe(
        constant % divisor === 0 ? "determined" : "contradictory",
      );
      expect(checkMixedGridSystem(system, rows, result)).toBe(true);
    }
});
