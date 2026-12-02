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

it("proves conflicts absent from individual reduced-row divisibility", () => {
  // x + z/2 = 0 and y + z/2 = 1/2 each admits integer points, but jointly
  // imply 2(x-y) = -1. RREF row checks alone do not find every lattice conflict.
  const rows = [row([2, 0, 1], 0), row([0, 2, 1], 1)];
  const result = solveMixedGridSystem(system, rows, 100, 0);
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
  expect(
    checkMixedGridSystem(system, rows, {
      status: "contradictory",
      indivisibleCombination: [0n, 1n, -1n],
    }),
  ).toBe(true);
});

it("eliminates shared coefficients to expose eight nonreduced grid conflicts", () => {
  // Eliminating z gives k*(5x-3y) = -3, which excludes integer x,y.
  for (const k of [2, 4, 7, 8, 11, 13, 16, 17]) {
    const rows = [row([k, 0, 3], 0), row([0, k, 5], 1)];
    expect(solveMixedSystem(system, rows, 100)?.status).toBe("underdetermined");
    const result = solveMixedGridSystem(system, rows, 100, 0);
    expect(result?.status).toBe("contradictory");
    expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
  }
});

it("agrees with parity on signed nonreduced rows in both source orders", () => {
  // Subtraction gives 2k(x-y) = -c. Odd c is impossible; even c has points.
  for (const k of [-1, 1])
    for (const sign of [-1, 1])
      for (const constant of [-4, -3, -2, -1, 0, 1, 2, 3]) {
        const rows = [row([2 * k, 0, sign], 0), row([0, 2, sign], constant)];
        for (const ordered of [rows, [...rows].reverse()]) {
          const result = solveMixedGridSystem(system, ordered, 100, 1000);
          expect(result?.status).toBe(
            constant % 2 ? "contradictory" : "underdetermined",
          );
          expect(checkMixedGridSystem(system, ordered, result!)).toBe(true);
        }
      }
});

it("combines repeated terms before exact pair elimination", () => {
  // The shared coefficients sum to 3 and 5; using individual terms misses it.
  const k = 2n ** 80n;
  const rows = [row([k, 0, 1], 0), row([0, k, 5], 1)];
  rows[0].terms.push({ variable: "z", coefficient: 2 });
  const result = solveMixedGridSystem(system, rows, 100, 0);
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
  expect(
    checkMixedGridSystem(system, [rows[0], row([0, k, 5], 0)], result!),
  ).toBe(false);
});

it("proves a three-row parity conflict missed by pair proposals", () => {
  // The sum is even on the left and odd on the right; no pair exposes it.
  const wide: RelationSystem = {
    ...system,
    variables: ["origin", "x", "y", "z", "u", "v", "w"].map((id) => ({
      id,
      size: 0,
    })),
  };
  const rows: LinearRelation[] = [
    {
      kind: "linear",
      terms: [
        { variable: "x", coefficient: 2 },
        { variable: "u", coefficient: 1 },
        { variable: "v", coefficient: 1 },
      ],
      constant: 0,
    },
    {
      kind: "linear",
      terms: [
        { variable: "y", coefficient: 2 },
        { variable: "v", coefficient: 1 },
        { variable: "w", coefficient: 1 },
      ],
      constant: 0,
    },
    {
      kind: "linear",
      terms: [
        { variable: "z", coefficient: 2 },
        { variable: "w", coefficient: 1 },
        { variable: "u", coefficient: 1 },
      ],
      constant: 1,
    },
  ];
  const result = solveMixedGridSystem(wide, rows, 1000, 0);
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(wide, rows, result!)).toBe(true);
  expect(
    checkMixedGridSystem(wide, rows, {
      status: "contradictory",
      indivisibleCombination: [0n, 1n, 1n, 1n],
    }),
  ).toBe(true);
});
