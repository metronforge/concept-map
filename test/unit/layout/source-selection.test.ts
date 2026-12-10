import assert from "node:assert/strict";
import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { correspondsRequired } from "../../../src/layout/difference/correspondence.js";
import { correspondsSelection } from "../../../src/layout/difference/correspondence-selection.js";
import { hintPaths } from "../../../src/layout/hints.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { createScope } from "../../../src/layout/math/scope.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";
import { compileMeasuredSource } from "../../../src/layout/shadow/compile.js";
import { prepareSelectionPredicates } from "../../../src/layout/shadow/selection.js";
import { freezeMeasurement } from "../../../src/layout/shadow/snapshot.js";
import { storage } from "../../../src/layout/shadow/work.js";
import { exactSource } from "./exact-source-fixture.js";

function fixture() {
  const source = exactSource(true);
  const { hints } = source.layout!;
  const gap = hints[3]!;
  assert.equal(gap.kind, "relation");
  // Simulates a responsive retry after another hint was removed. The
  // original paths are intentionally non-enumerable.
  source.edges.link = { from: "a", to: "z" };
  source.layout!.hints = [
    hints[0]!,
    { ...gap, exact: true, strength: "preferred" },
    { kind: "free", edge: "link", strength: "preferred" },
    { ...gap, exact: true, gap: 33, strength: "preferred" },
  ];
  Object.defineProperty(source, hintPaths, {
    value: [4, 7, 8, 10].map((i) => `layout.hints[${i}]`),
  });
  const budget = createBudget(
    {
      maxBits: 128,
      maxDimension: 24,
      storage: 12000,
      counters: { work: 45000, allocatedSlots: 32000 },
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  const snapshot = freezeMeasurement(
    source,
    buildProblem(source, measureLabel),
    fontTableMeasurer,
    "snapshot",
    undefined,
    owner,
  );
  return {
    compiled: compileMeasuredSource(snapshot, owner),
    budget,
    source,
    owner,
  };
}

test("preferred equations are separately owned selections on one model, with original paths", () => {
  const { compiled, budget, source, owner } = fixture();
  const ledger = compiled.model.ledger;
  const mandatoryLive = budget.snapshot().storage.live;
  // Caller mutation after freezing cannot change the captured gap.
  const mutable = source.layout?.hints[1];
  assert.equal(mutable?.kind, "relation");
  mutable.gap = 900;
  const prepared = prepareSelectionPredicates(compiled, budget);
  try {
    expect(correspondsRequired(compiled, budget)).toBe(true);
    expect(compiled.model.ledger).toBe(ledger);
    expect(ledger.groups.map(({ id }) => id)).toEqual(["layout.hints[4]"]);
    expect(
      prepared.entries.map(({ path, kind, reason }) => [path, kind, reason]),
    ).toEqual([
      ["layout.hints[7]", "relation", undefined],
      ["layout.hints[8]", "free", "unsupported"],
      ["layout.hints[10]", "relation", undefined],
    ]);
    const left = prepared.entries[0]?.scope;
    const right = prepared.entries[2]?.scope;
    assert(left && right);
    expect(left.model).toBe(compiled.model);
    expect(left.domain).toBe(compiled.scope.domain);
    expect(left.branch.kind).toBe("true");
    expect(left.selection.kind).toBe("and");
    expect(compiled.scope.selection.kind).toBe("true");
    expect(correspondsSelection(compiled, left, 1, budget)).toBe(true);
    expect(correspondsSelection(compiled, right, 1, budget)).toBe(false);
    const occurrence =
      left.selection.kind === "and" && left.selection.children[0];
    assert(occurrence && occurrence.kind === "atom");
    expect(occurrence.occurrence.origin).toBe("layout.hints[7]:x:relation");
    // A measured width of 60 and gap 32 gives a−m = −92 × 64.
    expect(occurrence.occurrence.row.bound).toEqual({
      numerator: -5888n,
      denominator: 1n,
    });
  } finally {
    const spent = budget.snapshot().settledSpent;
    prepared.release();
    prepared.release();
    expect(prepared.entries).toEqual([]);
    expect(budget.snapshot().storage.live).toBe(mandatoryLive);
    expect(budget.snapshot().settledSpent).toEqual(spent);
    owner.release();
  }
});

test("a scope from a different issued revision cannot match an equivalent preference", () => {
  const first = fixture();
  const second = fixture();
  const prepared = prepareSelectionPredicates(first.compiled, first.budget);
  try {
    const scope = prepared.entries[0]?.scope;
    assert(scope);
    expect(correspondsSelection(second.compiled, scope, 1, second.budget)).toBe(
      false,
    );
    const conditional = createScope(
      first.compiled.model,
      first.compiled.scope.domain,
      {
        formula: { kind: "false" },
        occurrences: [],
      },
    );
    expect(
      correspondsSelection(first.compiled, conditional, 1, first.budget),
    ).toBe(false);
    first.budget.finish();
    expect(prepared.entries).toEqual([]);
  } finally {
    prepared.release();
    first.owner.release();
    second.owner.release();
  }
});

test("exhausted preparation leaves only diagnostic entries and preserves mandatory authority", () => {
  const { compiled, owner } = fixture();
  const budget = createBudget(
    {
      maxBits: 128,
      maxDimension: 24,
      storage: 25,
      counters: { work: 1000, allocatedSlots: 25 },
    },
    createInvocation().invocation,
  );
  const prepared = prepareSelectionPredicates(compiled, budget);
  try {
    expect(prepared.entries.map(({ reason }) => reason)).toEqual([
      "unresolved",
      "unsupported",
      "unresolved",
    ]);
    expect(prepared.entries.every(({ scope }) => scope === undefined)).toBe(
      true,
    );
    expect(compiled.scope.selection.kind).toBe("true");
  } finally {
    const spent = budget.snapshot().settledSpent;
    prepared.release();
    expect(budget.snapshot().storage.live).toBe(0);
    expect(budget.snapshot().settledSpent).toEqual(spent);
    owner.release();
  }
});

test("a preferred pin stays an application policy input rather than an equality", () => {
  const source = exactSource(false);
  const first = source.layout!.hints[0]!;
  assert.equal(first.kind, "pin");
  source.layout!.hints = [{ ...first, strength: "preferred" }];
  const budget = createBudget(
    {
      maxBits: 128,
      maxDimension: 24,
      storage: 12000,
      counters: { work: 45000, allocatedSlots: 32000 },
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  const snapshot = freezeMeasurement(
    source,
    buildProblem(source, measureLabel),
    fontTableMeasurer,
    "snapshot",
    undefined,
    owner,
  );
  const compiled = compileMeasuredSource(snapshot, owner);
  const prepared = prepareSelectionPredicates(compiled, budget);
  try {
    expect(prepared.entries).toEqual([
      { path: "layout.hints[0]", kind: "pin", reason: "application-policy" },
    ]);
    expect(compiled.scope.model.ledger.groups).toEqual([]);
  } finally {
    prepared.release();
    owner.release();
  }
});
