import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import type { Formula } from "../../../../src/layout/math/formula.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel, type Model } from "../../../../src/layout/math/ledger.js";
import type { Control } from "../../../../src/layout/math/resource-values.js";
import { createRevisionSlot } from "../../../../src/layout/math/revision-trial.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const space = coordinateSpace({
  id: "coordinates",
  frame: "example",
  coordinates: [
    { id: "x", unit: "tick" },
    { id: "y", unit: "tick" },
  ],
});

function row(id: string, x: bigint, y: bigint, bound: bigint) {
  return {
    id,
    origin: `authored:${id}`,
    row: {
      relation: "eq",
      coefficients: [x, y].map((numerator) => ({ numerator, denominator: 1n })),
      bound: { numerator: bound, denominator: 1n },
    },
  };
}

const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const group = (id: string, formula = atom(id)) => ({ id, formula });
const model = (
  groups: readonly unknown[],
  occurrences: readonly unknown[],
  measurement = "m",
) =>
  createModel({ revisionLabel: "r", measurement, space, groups, occurrences });

function controls(
  work = 2500,
  signal?: { readonly aborted: boolean },
  maxBits = 8,
) {
  const control = createInvocation(signal);
  const budget = createBudget(
    {
      counters: {
        work,
        allocatedSlots: 2500,
        arithmetic: 2500,
        booleanNodes: 2500,
      },
      storage: 2500,
      maxBits,
      maxDimension: 2,
    },
    control.invocation,
  );
  return { budget, cancel: control.cancel };
}

function granted<T>(result: Control<T> | { kind: "stale" }) {
  if (result.kind !== "allowed")
    assert.fail(`Expected grant, got ${result.kind}`);
  return result.value;
}

function membership(
  formula: Formula,
  point: readonly [bigint, bigint],
): boolean {
  if ("children" in formula) {
    const truth = formula.children.map((child) => membership(child, point));
    return formula.kind === "and" ? truth.every(Boolean) : truth.some(Boolean);
  }
  if (!("occurrence" in formula)) return formula.kind === "true";
  const {
    coefficients: [a, b],
    bound,
    relation,
  } = formula.occurrence.row;
  assert.ok(a && b);
  const lhs =
    (a.numerator * point[0] * b.denominator +
      b.numerator * point[1] * a.denominator) *
    bound.denominator;
  const rhs = bound.numerator * a.denominator * b.denominator;
  return relation === "eq" ? lhs === rhs : lhs <= rhs;
}

function solutions(value: Model) {
  const candidates = [-1n, 0n, 1n, 2n];
  return candidates.flatMap((x) =>
    candidates.flatMap((y) =>
      value.ledger.groups.every((k) => membership(k.formula, [x, y]))
        ? [[x, y]]
        : [],
    ),
  );
}

test("an edit atomically inserts several groups and both coordinates of one group", () => {
  const old = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(old);
  const trial = granted(slot.begin(controls().budget));
  const batch = model(
    [
      {
        id: "both axes",
        formula: { kind: "and", children: [atom("x"), atom("y")] },
      },
      group("redundant"),
    ],
    [row("x", 1n, 0n, 1n), row("y", 0n, 1n, 2n), row("redundant", 2n, 0n, 2n)],
  );
  const candidate = granted(
    trial.edit({ revisionLabel: "r", withdraw: [], insert: batch }),
  );
  assert.equal(slot.current(), old);
  assert.deepEqual(solutions(candidate.model), [[1n, 2n]]);
  assert.deepEqual(
    candidate.model.ledger.occurrences.map((o) => o.origin),
    ["authored:x", "authored:y", "authored:redundant"],
  );
  assert.notEqual(
    candidate.model.ledger.occurrences[0]?.namespace,
    batch.ledger.occurrences[0]?.namespace,
  );
  assert.equal(granted(trial.publish(candidate)), candidate);
  assert.equal(slot.current(), candidate);
});

test("arbitrary withdrawal preserves overlapping alternatives and surviving redundant occurrences", () => {
  const choices = {
    id: "choices",
    formula: { kind: "or", children: [atom("x0"), atom("y0")] },
  };
  const x0 = row("x0", 1n, 0n, 0n);
  const y0 = row("y0", 0n, 1n, 0n);
  const both = row("both", 1n, 1n, 0n);
  const duplicate = row("duplicate", 2n, 2n, 0n);
  const base = model(
    [choices, group("both"), group("duplicate")],
    [x0, y0, both, duplicate],
  );
  const scope = createScope(base, originalDomain(space, { kind: "rational" }));
  const trial = granted(createRevisionSlot(scope).begin(controls().budget));
  const pruned = granted(
    trial.edit({ revisionLabel: "r", withdraw: ["both"] }),
  );
  const independentlyRebuilt = model(
    [choices, group("duplicate")],
    [x0, y0, duplicate],
  );
  assert.deepEqual(solutions(pruned.model), solutions(independentlyRebuilt));
  assert.deepEqual(solutions(pruned.model), [[0n, 0n]]);
  const widened = granted(
    trial.edit({ revisionLabel: "r", withdraw: ["duplicate"] }),
  );
  assert.deepEqual(solutions(widened.model), [
    [-1n, 0n],
    [0n, -1n],
    [0n, 0n],
    [0n, 1n],
    [0n, 2n],
    [1n, 0n],
    [2n, 0n],
  ]);
  assert.equal(
    pruned.model.ledger.occurrences.some((o) => o.id === "both"),
    false,
  );
  assert.equal(
    base.ledger.occurrences.some((o) => o.id === "both"),
    true,
  );
});

test("nested rollback restores a checked scope reference without refunding charges", () => {
  const base = model([group("x")], [row("x", 1n, 0n, 1n)]);
  const domain = originalDomain(space, {
    kind: "grid",
    step: { numerator: 1n, denominator: 2n },
  });
  const selected = createScope(base, domain, undefined, {
    formula: { kind: "false" },
    occurrences: [],
  });
  const budget = controls().budget;
  const slot = createRevisionSlot(createScope(base, domain));
  const trial = granted(slot.begin(budget));
  granted(trial.selectScope(selected));
  const narrowed = granted(
    trial.edit({
      revisionLabel: "r",
      withdraw: [],
      insert: model([group("y")], [row("y", 0n, 1n, 1n)]),
    }),
  );
  assert.equal(narrowed.selection.kind, "true");
  assert.equal(narrowed.domain, domain);
  assert.deepEqual(solutions(narrowed.model), [[1n, 1n]]);
  const spent = budget.snapshot();
  assert.equal(trial.rollback(), true);
  assert.equal(trial.current(), selected);
  assert.deepEqual(budget.snapshot(), spent);
  assert.deepEqual(trial.publish(narrowed), { kind: "stale" });
  assert.equal(trial.rollback(), true);
  assert.equal(trial.rollback(), false);
  assert.equal(trial.current(), slot.current());
  assert.deepEqual(solutions(narrowed.model), [[1n, 1n]]);
});

test("publication compares the trusted snapshot even if labels and scope repeat", () => {
  const base = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  const stale = granted(slot.begin(controls().budget));
  const first = granted(slot.begin(controls().budget));
  assert.equal(granted(first.publish(base)), base);
  assert.deepEqual(first.publish(base), { kind: "closed" });
  assert.deepEqual(stale.publish(base), { kind: "stale" });
  stale.discard();
  assert.deepEqual(stale.edit({ revisionLabel: "r", withdraw: [] }), {
    kind: "closed",
  });
});

test("bad edits, insufficient work, or a foreign scope leave the checkpoint unchanged", () => {
  const base = createScope(
    model([group("x")], [row("x", 1n, 0n, 1n)]),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  const { budget } = controls();
  const trial = granted(slot.begin(budget));
  for (const withdraw of [["absent"], ["x", "x"]])
    assert.throws(
      () => trial.edit({ revisionLabel: "r", withdraw }),
      /withdrawal/,
    );
  assert.throws(
    () =>
      trial.edit({
        revisionLabel: "r",
        withdraw: [],
        insert: model([group("x")], [row("x", 1n, 0n, 0n)]),
      }),
    /Duplicate/,
  );
  assert.throws(
    () =>
      trial.edit({
        revisionLabel: "r",
        withdraw: [],
        insert: model([], [], "different-measurement"),
      }),
    /Foreign/,
  );
  assert.throws(
    () => trial.selectScope(createScope(model([], []), base.domain)),
    /another revision/,
  );
  assert.ok(budget.snapshot().settledSpent.work > 0);
  assert.equal(budget.snapshot().storage.live, 1);
  assert.equal(trial.current(), base);
  assert.equal(slot.current(), base);
  const capped = controls(9);
  assert.deepEqual(
    granted(slot.begin(capped.budget)).edit({
      revisionLabel: "r",
      withdraw: [],
    }),
    { kind: "exhausted", resource: "work" },
  );
  assert.ok(capped.budget.snapshot().settledSpent.work > 0);
  const bitCapped = controls(2500, undefined, 0);
  assert.deepEqual(
    granted(slot.begin(bitCapped.budget)).edit({
      revisionLabel: "r",
      withdraw: [],
    }),
    { kind: "exhausted", resource: "bits" },
  );
  assert.equal(slot.current(), base);
});

test("cancellation and a rollback during a permitted poll cannot publish a different scope", () => {
  const base = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  let polling = () => false;
  const { budget, cancel } = controls(2500, {
    get aborted() {
      return polling();
    },
  });
  const trial = granted(slot.begin(budget));
  const candidate = granted(trial.edit({ revisionLabel: "r", withdraw: [] }));
  polling = () => {
    assert.equal(trial.rollback(), true);
    return false;
  };
  assert.deepEqual(trial.publish(candidate), { kind: "stale" });
  assert.equal(slot.current(), base);
  cancel();
  assert.deepEqual(trial.publish(base), { kind: "cancelled" });
  assert.equal(slot.current(), base);
  assert.ok(budget.snapshot().settledSpent.work > 0);
});

test("bounded differential withdrawal covers unequal rows and duplicated premises", () => {
  const entries = [
    ["x", 1n, 0n, 1n],
    ["double-x", 2n, 0n, 2n],
    ["sum", 1n, 2n, 3n],
    ["y", 0n, 1n, 1n],
  ] as const;
  const groups = entries.map(([id]) => group(id));
  const rows = entries.map((entry) => row(...entry));
  const base = createScope(
    model(groups, rows),
    originalDomain(space, { kind: "rational" }),
  );
  for (let mask = 0; mask < 16; mask++) {
    const remaining = (index: number) => (mask & (1 << index)) === 0;
    const oracle = model(
      groups.filter((_, index) => remaining(index)),
      rows.filter((_, index) => remaining(index)),
    );
    const trial = granted(createRevisionSlot(base).begin(controls().budget));
    const candidate = granted(
      trial.edit({
        revisionLabel: "r",
        withdraw: groups
          .filter((_, index) => !remaining(index))
          .map(({ id }) => id),
      }),
    );
    assert.deepEqual(
      solutions(candidate.model),
      solutions(oracle),
      `withdrawal subset ${mask}`,
    );
    assert.deepEqual(
      candidate.model.ledger.occurrences.map(({ id }) => id),
      oracle.ledger.occurrences.map(({ id }) => id),
    );
  }
});

test("a shared constant-only DAG rebuilds without expanding occurrences", () => {
  let shared: unknown = { kind: "true" };
  for (let i = 0; i < 50; i++)
    shared = { kind: "or", children: [shared, shared] };
  const base = createScope(
    model([{ id: "DAG", formula: shared }], []),
    originalDomain(space, { kind: "rational" }),
  );
  const { budget } = controls();
  const trial = granted(createRevisionSlot(base).begin(budget));
  const candidate = granted(trial.edit({ revisionLabel: "r", withdraw: [] }));
  assert.equal(candidate.model.ledger.occurrences.length, 0);
  const cloned = candidate.model.ledger.groups[0]?.formula;
  assert.ok(cloned && "children" in cloned);
  assert.notEqual(cloned, base.model.ledger.groups[0]?.formula);
  assert.equal(cloned.children[0], cloned.children[1]);
  assert.equal(budget.snapshot().settledSpent.booleanNodes, 51);
});

test("oversized trusted coefficients stop before rendering or normalizing them", () => {
  const huge = 1n << 120000n;
  const source = model([group("x")], [row("x", huge, 0n, 1n)]);
  const scope = createScope(
    source,
    originalDomain(space, { kind: "rational" }),
  );
  const { budget } = controls();
  const trial = granted(createRevisionSlot(scope).begin(budget));
  const original = BigInt.prototype.toString;
  BigInt.prototype.toString = function (radix?: number) {
    if (this.valueOf() === huge) assert.fail("Oversized coefficient rendered");
    return original.call(this, radix);
  };
  try {
    assert.deepEqual(trial.edit({ revisionLabel: "r", withdraw: [] }), {
      kind: "exhausted",
      resource: "bits",
    });
  } finally {
    BigInt.prototype.toString = original;
  }
  assert.equal(trial.current(), scope);
  assert.equal(budget.snapshot().settledSpent.arithmetic, 0);
});

test("staging branch or selection assumptions cannot change the original domain", () => {
  const original = originalDomain(space, { kind: "rational" });
  const base = createScope(model([], []), original);
  const trial = granted(createRevisionSlot(base).begin(controls().budget));
  const grid = originalDomain(space, {
    kind: "grid",
    step: { numerator: 1n, denominator: 1n },
  });
  assert.throws(
    () => trial.selectScope(createScope(base.model, grid)),
    /original domain/,
  );
  assert.equal(trial.current(), base);
});

test("trial creation admits overhead and live storage before returning state", () => {
  const base = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  const budget = createBudget(
    {
      counters: { work: 3, allocatedSlots: 3 },
      storage: 1,
      maxBits: 1,
      maxDimension: 2,
    },
    createInvocation().invocation,
  );
  assert.deepEqual(slot.begin(controls(0).budget), {
    kind: "exhausted",
    resource: "work",
  });
  const first = granted(slot.begin(budget));
  assert.equal(budget.snapshot().storage.live, 1);
  assert.deepEqual(slot.begin(budget), {
    kind: "exhausted",
    resource: "storage",
  });
  assert.equal(first.discard(), true);
  assert.equal(first.discard(), false);
  const second = granted(slot.begin(budget));
  assert.equal(budget.snapshot().settledSpent.work, 3);
  assert.equal(budget.snapshot().settledSpent.allocatedSlots, 2);
  assert.deepEqual(slot.begin(budget), { kind: "exhausted", resource: "work" });
  assert.equal(second.discard(), true);
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().settledSpent.allocatedSlots, 2);
  assert.equal(slot.current(), base);
});

test("cancelled and closed budgets refuse trials while existing owners can dispose", () => {
  const base = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  const { budget, cancel } = controls();
  const trial = granted(slot.begin(budget));
  cancel();
  assert.deepEqual(slot.begin(budget), { kind: "cancelled" });
  assert.deepEqual(trial.publish(base), { kind: "cancelled" });
  assert.equal(trial.discard(), true);
  assert.equal(trial.discard(), false);
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().settledSpent.work, 1);
  budget.finish();
  assert.deepEqual(slot.begin(budget), { kind: "closed" });

  const other = controls().budget;
  const outstanding = granted(slot.begin(other));
  other.finish();
  assert.equal(outstanding.discard(), true);
  assert.equal(outstanding.discard(), false);
  assert.equal(other.snapshot().settledSpent.allocatedSlots, 1);
  assert.equal(other.snapshot().storage.live, 0);
});

test("a cancelled admission retains no trial and publication releases an owned slot", () => {
  const base = createScope(
    model([], []),
    originalDomain(space, { kind: "rational" }),
  );
  const slot = createRevisionSlot(base);
  let polls = 0;
  const { budget: stopped } = controls(20, {
    get aborted() {
      return ++polls === 2;
    },
  });
  assert.deepEqual(slot.begin(stopped), { kind: "cancelled" });
  assert.equal(stopped.snapshot().settledSpent.work, 1);
  assert.equal(stopped.snapshot().settledSpent.allocatedSlots, 0);
  assert.equal(stopped.snapshot().storage.live, 0);

  const { budget } = controls(2);
  const owner = granted(slot.begin(budget));
  assert.equal(budget.snapshot().storage.live, 1);
  assert.equal(granted(owner.publish(base)), base);
  assert.equal(owner.discard(), false);
  assert.equal(owner.current(), base);
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().settledSpent.work, 2);
  assert.equal(budget.snapshot().settledSpent.allocatedSlots, 1);
});
