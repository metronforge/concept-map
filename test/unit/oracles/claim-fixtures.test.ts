import { expect, test } from "vitest";
import { branchCoverage, halfTickClaim } from "./claim-fixtures";
import { gridMember, gridMembers, integer, member } from "./exact-membership";

test("a submitted witness cannot choose its proposition or original grid", () => {
  const { formula, grid, point } = halfTickClaim;
  expect(member(formula, point)).toBe(true);
  expect(gridMember(grid, point)).toBe(false);
  // Altering the claimed origin makes the evidence locally consistent.
  const submittedGrid = {
    ...grid,
    axes: [{ ...grid.axes[0], origin: point[0] }],
  };
  expect(gridMember(submittedGrid, point)).toBe(true);

  const tamperedPoint = [integer(1n)];
  expect(gridMember(grid, tamperedPoint)).toBe(true);
  expect(member(formula, tamperedPoint)).toBe(false);
  expect(member({ ...formula, right: integer(2n) }, tamperedPoint)).toBe(true);
});

test("an empty branch and a surviving branch need not cover the declared box", () => {
  const { base, excluded, surviving, uncovered, grid } = branchCoverage;
  expect([...gridMembers({ and: [base, excluded] }, grid)]).toEqual([]);
  expect([...gridMembers({ and: [base, surviving] }, grid)]).toEqual([
    [integer(1n)],
  ]);
  expect(member(base, uncovered)).toBe(true);
  expect(gridMember(grid, uncovered)).toBe(true);
  expect(member({ or: [excluded, surviving] }, uncovered)).toBe(false);
});
