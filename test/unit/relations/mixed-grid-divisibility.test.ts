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
const row = (
  a: number | bigint,
  b: number | bigint,
  constant: number | bigint,
): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});

it("proves divisibility conflicts despite rational freedom", () => {
  // Without a divisibility fallback these eight impossible grid systems are null.
  for (const divisor of [2, 3, 4, 5, 7, 11, 13, 17]) {
    const rows = [row(divisor, 2 * divisor, 1)];
    expect(solveMixedSystem(system, rows, 100)?.status).toBe("underdetermined");
    const result = solveMixedGridSystem(system, rows, 100, 0);
    expect(result?.status).toBe("contradictory");
    expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
  }
});

it("rejects altered equalities and invalid source-row indices", () => {
  // Trusting the alleged row index or the old constant admits false conflicts.
  const rows = [row(2, 4, 1)];
  const result = solveMixedGridSystem(system, rows, 100, 0)!;
  expect(checkMixedGridSystem(system, [row(2, 4, 2)], result)).toBe(false);
  expect(checkMixedGridSystem(system, [], result)).toBe(false);
  for (const indivisibleEquality of [-1, 0, 0.5, 2, NaN, Infinity])
    expect(
      checkMixedGridSystem(system, rows, {
        status: "contradictory",
        indivisibleEquality,
      }),
    ).toBe(false);
  const unknown = row(2, 4, 1);
  unknown.terms[0].variable = "unknown";
  expect(checkMixedGridSystem(system, [unknown], result)).toBe(false);
});

it("combines repeated variables before testing divisibility", () => {
  // Taking the gcd of individual terms misses a+a+4b=1 and misreads cancellation.
  const repeated: LinearRelation = {
    ...row(1, 4, 1),
    terms: [...row(1, 4, 1).terms, { variable: "a", coefficient: 1 }],
  };
  const result = solveMixedGridSystem(system, [repeated], 100, 0)!;
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(system, [repeated], result)).toBe(true);
  const cancel: LinearRelation = {
    ...row(2, 0, 1),
    terms: [...row(2, 0, 1).terms, { variable: "a", coefficient: -2 }],
  };
  expect(checkMixedGridSystem(system, [cancel], result)).toBe(false);
  expect(checkMixedGridSystem(system, [row(1, 4, 1)], result)).toBe(false);
});

it("checks signed divisibility against 64 direct integer controls", () => {
  // Mishandling negative gcds or confusing divisible rows with conflicts fails.
  for (const d of [-4, -3, -2, -1, 1, 2, 3, 4])
    for (const constant of [-4, -3, -2, -1, 0, 1, 2, 3]) {
      const rows = [row(2 * d, 4 * d, constant)];
      const impossible = constant % (2 * d) !== 0;
      const result = solveMixedGridSystem(system, rows, 100, 100);
      expect(result?.status).toBe(
        impossible ? "contradictory" : "underdetermined",
      );
      expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
      expect(
        checkMixedGridSystem(system, rows, {
          status: "contradictory",
          indivisibleEquality: 1,
        }),
      ).toBe(impossible);
    }
});

it("keeps large coefficients exact and rejects unsafe numbers", () => {
  // Converting bigint coefficients through Number can lose the odd constant.
  const divisor = 2n ** 80n;
  const rows = [row(-divisor, 3n * divisor, divisor + 1n)];
  const result = solveMixedGridSystem(system, rows, 100, 0)!;
  expect(result?.status).toBe("contradictory");
  expect(checkMixedGridSystem(system, rows, result)).toBe(true);
  expect(
    checkMixedGridSystem(
      system,
      [row(-divisor, 3n * divisor, divisor)],
      result,
    ),
  ).toBe(false);
  expect(
    checkMixedGridSystem(system, [row(Number(divisor), 0, 1)], result),
  ).toBe(false);
});
