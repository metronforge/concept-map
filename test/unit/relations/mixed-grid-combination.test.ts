import { expect, it } from "vitest";
import { solveMixedGridSystem } from "../../../src/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem } from "../../../src/layout/relations/check-mixed-grid-system.js";
import { solveMixedSystem } from "../../../src/layout/relations/mixed-system.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const system: RelationSystem = {
  variables: ["origin", "x", "y", "z"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: [],
};
const row = (
  coefficients: (number | bigint)[],
  constant: number | bigint,
): LinearRelation => ({
  kind: "linear",
  terms: coefficients.map((coefficient, i) => ({
    variable: ["x", "y", "z"][i],
    coefficient,
  })),
  constant,
});

it("proves grid conflicts that require combining equalities", () => {
  // Each input has gcd one; subtraction gives 2y - 2kz = -1.
  for (const k of [1, 2, 3, 5, 7, 11, 13, 17]) {
    const rows = [row([1, 1, 0], 0), row([1, -1, 2 * k], 1)];
    expect(solveMixedSystem(system, rows, 100)?.status).toBe("underdetermined");
    const result = solveMixedGridSystem(system, rows, 100, 0);
    expect(result?.status).toBe("contradictory");
    expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
  }
});

it("rejects changed rows and malformed combination weights", () => {
  // Trusting the alleged combination rather than summing source rows is unsound.
  const rows = [row([1, 1, 0], 0), row([1, -1, 2], 1)];
  const proof = {
    status: "contradictory",
    indivisibleCombination: [0n, 1n, -1n],
  } as const;
  const checked = (weights: bigint[]) =>
    checkMixedGridSystem(system, rows, {
      status: "contradictory",
      indivisibleCombination: weights,
    });
  expect(checked([...proof.indivisibleCombination])).toBe(true);
  expect(checked([0n, -3n, 3n])).toBe(true);
  expect(checked([0n, 1n, 1n])).toBe(true);
  for (const weights of [
    [],
    [0n, 1n],
    [0n, 1n, -1n, 0n],
    [0n, 0n, 0n],
    [0n, 1n, 0n],
    [0n, 1n, undefined as unknown as bigint],
    [0n, 1n, 1 as unknown as bigint],
  ])
    expect(checked(weights)).toBe(false);
  expect(
    checkMixedGridSystem(system, [rows[0], row([1, -1, 2], 2)], {
      status: "contradictory",
      indivisibleCombination: [0n, 1n, -1n],
    }),
  ).toBe(false);
});

it("agrees with parity on signed coupled equalities", () => {
  // A sign mistake or lost denominator accepts even constants as conflicts.
  for (const k of [-4, -3, -2, -1, 1, 2, 3, 4])
    for (const constant of [-4, -3, -2, -1, 0, 1, 2, 3]) {
      const rows = [row([1, 1, 0], 0), row([1, -1, 2 * k], constant)];
      const result = solveMixedGridSystem(system, rows, 100, 1000);
      expect(result?.status).toBe(
        constant % 2 ? "contradictory" : "underdetermined",
      );
      expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
      const reverse = solveMixedGridSystem(
        system,
        [...rows].reverse(),
        100,
        1000,
      );
      expect(reverse?.status).toBe(result?.status);
      expect(checkMixedGridSystem(system, [...rows].reverse(), reverse!)).toBe(
        true,
      );
    }
});

it("retains exact large integer combination coefficients", () => {
  // A Number conversion erases the odd constant above 2^80.
  const k = 2n ** 80n;
  const rows = [row([1n, 1n, 0n], 0n), row([1n, -1n, 2n * k], k + 1n)];
  const result = solveMixedGridSystem(system, rows, 100, 0);
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
});

it("leaves conflicts absent from reduced-row divisibility undecided", () => {
  // x + z/2 = 0 and y + z/2 = 1/2 each admits integer points, but jointly
  // imply 2(x-y) = -1. RREF row checks alone do not find every lattice conflict.
  const rows = [row([2, 0, 1], 0), row([0, 2, 1], 1)];
  expect(solveMixedGridSystem(system, rows, 100, 0)).toBeNull();
  expect(
    checkMixedGridSystem(system, rows, {
      status: "contradictory",
      indivisibleCombination: [0n, 1n, -1n],
    }),
  ).toBe(true);
});
