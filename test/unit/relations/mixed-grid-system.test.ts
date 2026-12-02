import { expect, it } from "vitest";
import { solveMixedGridSystem } from "../../../src/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem } from "../../../src/layout/relations/check-mixed-grid-system.js";
import { solveMixedSystem } from "../../../src/layout/relations/mixed-system.js";
import { ratio } from "../../../src/layout/relations/rational.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";
import type { LinearRelation } from "../../../src/layout/relations/linear.js";

const system: RelationSystem = {
  variables: ["origin", "a", "b"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: ["a", "b"].map((to) => ({
    id: to,
    from: "origin",
    to,
    kind: "minimum",
    gap: 0,
  })),
};
const row = (a: number, b: number, constant: number): LinearRelation => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});
const bounded: RelationSystem = {
  ...system,
  relations: [
    ...system.relations,
    ...["a", "b"].map((from) => ({
      id: `${from}-upper`,
      from,
      to: "origin",
      kind: "minimum" as const,
      gap: -1 / 64,
    })),
  ],
};

it("returns checked grid statuses from source bounds and caller equalities", () => {
  // Rejecting integral rational uniqueness or trusting mere feasibility fails.
  for (const [constant, status] of [
    [0, "determined"],
    [1, "underdetermined"],
    [-1, "contradictory"],
  ] as const) {
    const rows = [row(1, 1, constant)];
    const result = solveMixedGridSystem(system, rows, 100, 100)!;
    expect(result.status).toBe(status);
    expect(checkMixedGridSystem(system, rows, result)).toBe(true);
  }
});

it("constructs integer pairs when rational motion uses fractional ticks", () => {
  const input: RelationSystem = {
    ...system,
    relations: [{ ...system.relations[0], gap: 1 / 64 }],
  };
  const rows = [row(1, -2, 0)];
  const result = solveMixedGridSystem(input, rows, 100, 100)!;
  expect(result.status).toBe("underdetermined");
  expect(checkMixedGridSystem(input, rows, result)).toBe(true);
  if (result.status !== "underdetermined") throw new Error("Expected pair");
  expect(result.values.every((p) => p.every((v) => v.denominator === 1n))).toBe(
    true,
  );
  expect(solveMixedGridSystem(input, rows, 100, 0)).toBeNull();
});

it("keeps grid-only uniqueness and fractional singletons undecided", () => {
  // In [0,1]^2, a=2b moves rationally but only (0,0) is integral.
  expect(solveMixedGridSystem(bounded, [row(1, -2, 0)], 100, 1000)).toBeNull();
  // A rational singleton at (1/2,0) has no grid solution, no Farkas proof.
  expect(
    solveMixedGridSystem(system, [row(2, 0, 1), row(0, 1, 0)], 100, 1000),
  ).toBeNull();
});

it("rejects rational-only proofs, changed source pins and incomplete uniqueness", () => {
  const fractionalRows = [row(2, 0, 1), row(0, 1, 0)];
  const fractional = solveMixedSystem(system, fractionalRows, 100)!;
  expect(checkMixedGridSystem(system, fractionalRows, fractional)).toBe(false);
  const movingRows = [row(1, -2, 0)];
  const rationalPair = solveMixedSystem(bounded, movingRows, 100)!;
  expect(checkMixedGridSystem(bounded, movingRows, rationalPair)).toBe(false);
  const rows = [row(1, 1, 0)];
  const fixed = solveMixedGridSystem(system, rows, 100, 100)!;
  if (fixed.status !== "determined") throw new Error("Expected uniqueness");
  expect(checkMixedGridSystem(system, rows, { ...fixed, fixed: [] })).toBe(
    false,
  );
  expect(
    checkMixedGridSystem(
      { ...system, anchors: [{ ...system.anchors[0], position: 1 / 64 }] },
      rows,
      fixed,
    ),
  ).toBe(false);
  expect(
    checkMixedGridSystem(system, rows, { ...fixed, point: [ratio(1n)] }),
  ).toBe(false);
  expect(checkMixedGridSystem(system, rows, null!)).toBe(false);
  expect(
    checkMixedGridSystem(system, rows, { status: "unknown" } as never),
  ).toBe(false);
});

it("validates both budgets even on branches needing no grid search", () => {
  expect(solveMixedGridSystem(system, [row(1, 1, 0)], 0, 100)).toBeNull();
  for (const cap of [-1, 0.5, Infinity, NaN]) {
    expect(() => solveMixedGridSystem(system, [], cap, 100)).toThrow(
      RangeError,
    );
    for (const constant of [-1, 0, 1])
      expect(() =>
        solveMixedGridSystem(system, [row(1, 1, constant)], 100, cap),
      ).toThrow(RangeError);
  }
  expect(() =>
    solveMixedGridSystem({ ...system, anchors: [] }, [], 100, 100),
  ).toThrow();
  expect(
    checkMixedGridSystem({ ...system, anchors: [] }, [], {} as never),
  ).toBe(false);
});

it("agrees with exhaustive grid enumeration for small bounded coupled systems", () => {
  // An unchecked rational pair or a uniqueness claim after local failure fails.
  for (const a of [-2, -1, 1, 2])
    for (const b of [-2, -1, 1, 2])
      for (const constant of [-1, 0, 1, 2]) {
        const points = [];
        for (let x = 0; x <= 1; x++)
          for (let y = 0; y <= 1; y++)
            if (a * x + b * y === constant) points.push([0, x, y]);
        const rows = [row(a, b, constant)];
        const result = solveMixedGridSystem(bounded, rows, 1000, 1000);
        if (points.length > 1) expect(result?.status).toBe("underdetermined");
        if (!result) continue;
        expect(checkMixedGridSystem(bounded, rows, result)).toBe(true);
        if (result.status === "contradictory") expect(points).toHaveLength(0);
        if (result.status === "determined") expect(points).toHaveLength(1);
        if (result.status === "underdetermined")
          expect(points.length).toBeGreaterThan(1);
      }
});

it("finds distant grid motion along coprime equality directions", () => {
  // Local floor/ceil neighborhoods miss the first nonzero integer solutions.
  // Omitting direction extrapolation makes all eight results undecided.
  for (const [a, b] of [
    [10, 21],
    [11, 23],
    [12, 25],
    [13, 27],
    [14, 29],
    [15, 31],
    [16, 33],
    [17, 35],
  ]) {
    const rows = [row(a, -b, 0)];
    const result = solveMixedGridSystem(system, rows, 1000, 1000);
    expect(result?.status).toBe("underdetermined");
    expect(checkMixedGridSystem(system, rows, result!)).toBe(true);
    if (result?.status !== "underdetermined") throw new Error("Expected pair");
    expect(result.values).toEqual([
      [ratio(0n), ratio(0n), ratio(0n)],
      [ratio(0n), ratio(BigInt(b)), ratio(BigInt(a))],
    ]);
  }
});
