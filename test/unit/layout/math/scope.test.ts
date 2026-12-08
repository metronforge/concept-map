import { expect, test } from "vitest";
import { createModel } from "../../../../src/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
  requireScope,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";
import { atom, inModel, inScope, r, row } from "./denotation.js";

const input = {
  id: "X",
  frame: "origin",
  coordinates: [{ id: "x", unit: "u" }],
};
const space = coordinateSpace(input);
const model = (coordinateSpace = space) =>
  createModel({
    revisionLabel: "r",
    measurement: "m",
    space: coordinateSpace,
    occurrences: [row("r", 2n, "le")],
    groups: [{ id: "g", formula: atom("r") }],
  });
const predicate = (x: bigint, relation: "eq" | "le" = "eq") => ({
  occurrences: [row("r", x, relation)],
  formula: atom("r"),
});

test("branch and preference restrict independently without changing the mandatory ledger", () => {
  const base = model();
  const domain = originalDomain(space, { kind: "rational" });
  const current = createScope(base, domain, predicate(1n, "le"), predicate(1n));
  expect(current.model).toBe(base);
  expect(inModel(base, [r(2n)])).toBe(true);
  expect([0n, 1n, 2n].map((x) => inScope(current, [r(x)]))).toEqual([
    false,
    true,
    false,
  ]);
  if (current.branch.kind !== "atom" || current.selection.kind !== "atom")
    throw new Error("Expected separate atom scopes");
  expect(
    new Set([
      base.ledger.occurrences[0].namespace,
      current.branch.occurrence.namespace,
      current.selection.occurrence.namespace,
    ]).size,
  ).toBe(3);
});

test("exact grid and rational views of the same model admit different points", () => {
  const base = model();
  const step = r(2n, 128n);
  const grid = originalDomain(space, { kind: "grid", step });
  step.numerator = 99n;
  const onGrid = createScope(base, grid);
  const rational = createScope(
    base,
    originalDomain(space, { kind: "rational" }),
  );
  expect(inScope(rational, [r(1n, 128n)])).toBe(true);
  expect(inScope(onGrid, [r(1n, 128n)])).toBe(false);
  expect(inScope(onGrid, [r(-3n, 64n)])).toBe(true);
});

test("rejects invalid grid steps, forged model or domain, and other spaces", () => {
  const base = model();
  const domain = originalDomain(space, { kind: "rational" });
  expect(() => createScope(model(coordinateSpace(input)), domain)).toThrow(
    /foreign original domain/,
  );
  expect(() => createScope(base, { ...domain })).toThrow(/Unvalidated/);
  expect(() => createScope({ ...base }, domain)).toThrow(/Unvalidated model/);
  for (const step of [r(0n), r(-1n), r(1n, 0n)])
    expect(() => originalDomain(space, { kind: "grid", step })).toThrow(
      RangeError,
    );
  expect(() => originalDomain(space, { kind: "lattice" })).toThrow(
    /Unsupported original domain/,
  );
});

test("rejects scope references to mandatory rows and mismatched dimensions", () => {
  const base = model();
  const domain = originalDomain(space, { kind: "rational" });
  expect(() =>
    createScope(base, domain, { occurrences: [], formula: atom("r") }),
  ).toThrow(/Missing or repeated occurrence/);
  const bad = {
    ...row("r", 0n),
    row: { ...row("r", 0n).row, coefficients: [] },
  };
  expect(() =>
    createScope(base, domain, undefined, {
      occurrences: [bad],
      formula: atom("r"),
    }),
  ).toThrow(/dimension mismatch/);
});

test("zero-dimensional scope retains the unique empty grid point", () => {
  const empty = coordinateSpace({ id: "0", frame: "0", coordinates: [] });
  const base = createModel({
    revisionLabel: "r",
    measurement: "m",
    space: empty,
    occurrences: [],
    groups: [],
  });
  const grid = originalDomain(empty, { kind: "grid", step: r(1n, 64n) });
  expect(inScope(createScope(base, grid), [])).toBe(true);
  const excluded = createScope(base, grid, {
    occurrences: [],
    formula: { kind: "or", children: [] },
  });
  expect(inScope(excluded, [])).toBe(false);
});

test("accepts the issued scope and rejects copies and mixed-context values", () => {
  const base = model();
  const other = model();
  const domain = originalDomain(space, { kind: "rational" });
  const first = createScope(base, domain, predicate(1n), predicate(1n, "le"));
  const second = createScope(other, domain, predicate(1n), predicate(1n, "le"));
  expect(requireScope(first)).toBe(first);
  expect(second.model.revisionLabel).toBe(first.model.revisionLabel);
  expect(inScope(second, [r(1n)])).toBe(true);
  expect(inScope(first, [r(1n)])).toBe(true);
  expect(requireScope(second)).not.toBe(first);
  expect(() => requireScope(Object.freeze({ ...first }))).toThrow(
    /Unvalidated scope/,
  );
  expect(() =>
    requireScope({ ...first, model: other, branch: second.branch }),
  ).toThrow(/Unvalidated scope/);
  expect(() => createScope(base, domain, second.branch)).toThrow(
    /Missing data property/,
  );
});

test("changing branch, selection or step issues a separately bound scope", () => {
  const base = model();
  const unit = originalDomain(space, { kind: "grid", step: r(1n) });
  const half = originalDomain(space, { kind: "grid", step: r(1n, 2n) });
  const original = createScope(
    base,
    unit,
    predicate(2n, "le"),
    predicate(1n, "le"),
  );
  const changedBranch = createScope(
    base,
    unit,
    predicate(0n),
    predicate(1n, "le"),
  );
  const changedSelection = createScope(
    base,
    unit,
    predicate(2n, "le"),
    predicate(0n),
  );
  const changedGrid = createScope(
    base,
    half,
    predicate(2n, "le"),
    predicate(1n, "le"),
  );
  const scopes = [original, changedBranch, changedSelection, changedGrid];
  expect(new Set(scopes.map(requireScope)).size).toBe(4);
  expect(scopes.map((scope) => inScope(scope, [r(1n)]))).toEqual([
    true,
    false,
    false,
    true,
  ]);
  expect(scopes.map((scope) => inScope(scope, [r(1n, 2n)]))).toEqual([
    false,
    false,
    false,
    true,
  ]);
  expect(inModel(base, [r(2n)])).toBe(true);
});
