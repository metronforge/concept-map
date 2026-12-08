import {
  integer,
  type FiniteGrid,
  type Formula,
  type Point,
} from "./exact-membership";

const bound = (coefficient: bigint, right: bigint): Formula => ({
  coefficients: [integer(coefficient)],
  relation: "le",
  right: integer(right),
});

// These data are independent of evidence dialects and runtime identities.
// C0, C2 and C3 can translate them to the candidate's accepted contracts.
export const halfTickClaim = {
  formula: { coefficients: [integer(2n)], relation: "eq", right: integer(1n) },
  point: [[1n, 2n]],
  grid: {
    step: integer(1n),
    axes: [{ origin: integer(0n), first: 0n, last: 1n }],
  },
} as const satisfies { formula: Formula; point: Point; grid: FiniteGrid };

export const branchCoverage = {
  base: { and: [bound(-1n, 0n), bound(1n, 1n)] },
  excluded: bound(1n, -1n),
  surviving: bound(-1n, -1n),
  uncovered: [integer(0n)],
  grid: halfTickClaim.grid,
} as const satisfies {
  base: Formula;
  excluded: Formula;
  surviving: Formula;
  uncovered: Point;
  grid: FiniteGrid;
};
