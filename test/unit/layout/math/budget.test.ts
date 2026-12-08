import assert from "node:assert/strict";
import { test } from "vitest";
import {
  createBudget,
  requireBudget,
  type Budget,
} from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import {
  productBitBound,
  resourceKeys,
  sumBitBound,
  type Charges,
  type Control,
  type Counter,
} from "../../../../src/layout/math/resource-values.js";

function take<T>(outcome: Control<T>): T {
  assert.equal(outcome.kind, "allowed");
  if (outcome.kind !== "allowed") throw new Error("Expected permission");
  return outcome.value;
}

function make(counters: Charges = {}, storage = 0, cap = 64) {
  const { invocation } = createInvocation();
  return createBudget(
    { counters, storage, maxBits: cap, maxDimension: cap },
    invocation,
  );
}

function conserved(budget: Budget): void {
  const state = budget.snapshot();
  for (const key of resourceKeys) {
    assert.equal(
      state.spent[key] + state.reserved[key] + state.available[key],
      state.limit[key],
    );
    assert.ok(state.available[key] >= 0);
    assert.ok(state.spent[key] >= 0);
    assert.ok(state.reserved[key] >= 0);
  }
  assert.ok(state.storage.live + state.storage.reserved <= state.storage.limit);
  assert.ok(state.storage.peakCommitted <= state.storage.limit);
  assert.ok(state.storage.live >= 0);
  assert.ok(state.storage.reserved >= 0);
}

test("limits are owned, finite, integral, and missing dimensions are zero", () => {
  const input = { work: 5 };
  const budget = make(input);
  input.work = 99;
  assert.equal(budget.snapshot().limit.work, 5);
  assert.equal(budget.snapshot().limit.arithmetic, 0);
  assert.throws(() => requireBudget({ ...budget }), TypeError);
  assert.equal(requireBudget(budget), budget);
  for (const work of [-1, 0.5, NaN, Infinity, 2 ** 53]) {
    assert.throws(() => make({ work }), RangeError);
    assert.throws(() => budget.charge({ work }), RangeError);
    assert.throws(
      () => budget.reserve({ counters: { work }, storage: 0 }),
      RangeError,
    );
  }
  assert.throws(() => make({}, -1), RangeError);
  assert.throws(() => make({}, 0, Infinity), RangeError);
  assert.deepEqual(budget.snapshot().spent, make().snapshot().spent);
  conserved(budget);
});

test("zero and maximal safe integer budgets cannot wrap or create credit", () => {
  const zero = make();
  take(zero.charge({ work: 0 }));
  assert.deepEqual(zero.charge({ work: 1 }), {
    kind: "exhausted",
    resource: "work",
  });
  const max = Number.MAX_SAFE_INTEGER;
  const budget = make({ work: max });
  take(budget.charge({ work: max - 1 }));
  take(budget.charge({ work: 1 }));
  assert.deepEqual(budget.charge({ work: 1 }), {
    kind: "exhausted",
    resource: "work",
  });
  assert.equal(budget.snapshot().spent.work, max);
  conserved(budget);
});

test("a failed multi-resource operation changes neither counter nor storage", () => {
  const budget = make({ work: 5, proofSteps: 1, allocatedSlots: 3 }, 1);
  const before = budget.snapshot();
  assert.deepEqual(budget.charge({ work: 4, proofSteps: 2 }), {
    kind: "exhausted",
    resource: "proofSteps",
  });
  assert.deepEqual(budget.snapshot(), before);
  assert.deepEqual(
    budget.reserve({ counters: { work: 4, proofSteps: 2 }, storage: 0 }),
    { kind: "exhausted", resource: "proofSteps" },
  );
  assert.deepEqual(budget.snapshot(), before);
  assert.deepEqual(budget.reserve({ counters: { work: 4 }, storage: 2 }), {
    kind: "exhausted",
    resource: "storage",
  });
  assert.deepEqual(budget.allocate(2), {
    kind: "exhausted",
    resource: "storage",
  });
  assert.deepEqual(budget.snapshot(), before);
  conserved(budget);
});

test("rolling back a child that spent three of five units leaves only two", () => {
  const root = make({ work: 5 });
  const child = take(root.reserve({ counters: { work: 4 }, storage: 0 }));
  assert.equal(root.snapshot().available.work, 1);
  assert.deepEqual(root.reserve({ counters: { work: 2 }, storage: 0 }), {
    kind: "exhausted",
    resource: "work",
  });
  take(child.charge({ work: 3 }));
  child.finish();
  child.finish();
  assert.equal(root.snapshot().spent.work, 3);
  assert.equal(root.snapshot().available.work, 2);
  assert.deepEqual(child.charge({ work: 1 }), { kind: "closed" });
  take(root.charge({ work: 2 }));
  assert.equal(root.snapshot().spent.work, 5);
  conserved(root);
  conserved(child);
});

test("closing an exceptional subtree settles every descendant exactly once", () => {
  const root = make({ work: 9, allocatedSlots: 8 }, 6);
  const child = take(
    root.reserve({ counters: { work: 7, allocatedSlots: 5 }, storage: 4 }),
  );
  const grandchild = take(
    child.reserve({ counters: { work: 4, allocatedSlots: 3 }, storage: 3 }),
  );
  const lease = take(grandchild.allocate(2));
  assert.throws(() => {
    try {
      take(child.charge({ work: 2 }));
      take(grandchild.charge({ work: 3 }));
      throw new Error("external failure");
    } finally {
      child.finish();
    }
  }, /external failure/);
  grandchild.finish();
  assert.equal(lease.release(), false);
  assert.equal(root.snapshot().spent.work, 5);
  assert.equal(root.snapshot().available.work, 4);
  assert.equal(root.snapshot().spent.allocatedSlots, 2);
  assert.equal(root.snapshot().storage.reserved, 0);
  assert.equal(root.snapshot().storage.peakCommitted, 4);
  assert.deepEqual(grandchild.checkpoint(), { kind: "closed" });
  [root, child, grandchild].forEach(conserved);
});

test("live storage release does not refund cumulative allocations", () => {
  const budget = make({ allocatedSlots: 6 }, 3);
  const lease = take(budget.allocate(3));
  assert.deepEqual(budget.allocate(1), {
    kind: "exhausted",
    resource: "storage",
  });
  assert.equal(lease.release(), true);
  assert.equal(lease.release(), false);
  take(budget.allocate(3));
  assert.deepEqual(budget.allocate(1), {
    kind: "exhausted",
    resource: "allocatedSlots",
  });
  budget.finish();
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().storage.peakCommitted, 3);
  assert.equal(budget.snapshot().spent.allocatedSlots, 6);
  conserved(budget);
});

test("check dimensions and the exact size product before allowing storage", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const budget = make({ allocatedSlots: max }, max, max);
  const before = budget.snapshot();
  assert.deepEqual(budget.allocateCells(max, 2), {
    kind: "exhausted",
    resource: "allocatedSlots",
  });
  assert.deepEqual(budget.snapshot(), before);
  const smaller = make({ allocatedSlots: 100 }, 100, 4);
  assert.equal(smaller.checkDimension(4).kind, "allowed");
  assert.deepEqual(smaller.checkDimension(5), {
    kind: "exhausted",
    resource: "dimension",
  });
  assert.deepEqual(smaller.allocateCells(5, 0), {
    kind: "exhausted",
    resource: "dimension",
  });
  const lease = take(smaller.allocateCells(4, 3));
  assert.equal(smaller.snapshot().spent.allocatedSlots, 12);
  lease.release();
  conserved(smaller);
});

test("arithmetic consumes only an admitted operation and bounds are conservative", () => {
  const budget = make({ arithmetic: 2 }, 0, 8);
  assert.equal(sumBitBound(6, 7), 8n);
  assert.equal(productBitBound(4, 4), 8n);
  assert.equal(
    productBitBound(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    18014398509481982n,
  );
  assert.deepEqual(budget.arithmetic(9, 1n, 1), {
    kind: "exhausted",
    resource: "bits",
  });
  assert.deepEqual(budget.arithmetic(4, productBitBound(4, 5), 1), {
    kind: "exhausted",
    resource: "bits",
  });
  assert.equal(budget.snapshot().spent.arithmetic, 0);
  take(budget.arithmetic(4, productBitBound(4, 4), 2));
  assert.deepEqual(budget.arithmetic(1, 2n, 1), {
    kind: "exhausted",
    resource: "arithmetic",
  });
  conserved(budget);
});

// Independent reference: individual tokens have owners, not aggregate counters.
// A reserve moves unused tokens. Settling moves both used and unused tokens.
function sequence(seed: number) {
  let random = seed;
  const next = (n: number) => {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    return random % n;
  };
  const root = make({ work: 12, proofSteps: 7 });
  const tokens = [
    ...Array.from({ length: 12 }, () => ({
      owner: "r",
      spent: false,
      key: "work" as const,
    })),
    ...Array.from({ length: 7 }, () => ({
      owner: "r",
      spent: false,
      key: "proofSteps" as const,
    })),
  ];
  const active = new Map([["r", root]]);
  let id = 0;
  const trace: unknown[] = [];
  for (let step = 0; step < 80; step++) {
    const owners = [...active.keys()];
    const owner = owners[next(owners.length)];
    const budget = active.get(owner)!;
    const amount = { work: next(5), proofSteps: next(3) };
    const free = (key: Counter) =>
      tokens.filter((t) => t.owner === owner && !t.spent && t.key === key);
    const grant =
      free("work").length >= amount.work &&
      free("proofSteps").length >= amount.proofSteps;
    const action = next(3);
    if (action === 0) {
      const result = budget.charge(amount);
      assert.equal(result.kind === "allowed", grant);
      if (grant) {
        for (const key of ["work", "proofSteps"] as const)
          for (const token of free(key).slice(0, amount[key]))
            token.spent = true;
      }
      trace.push(result.kind);
    } else if (action === 1) {
      const result = budget.reserve({ counters: amount, storage: 0 });
      assert.equal(result.kind === "allowed", grant);
      if (result.kind === "allowed") {
        const child = `${owner}/${id++}`;
        active.set(child, result.value);
        for (const key of ["work", "proofSteps"] as const)
          for (const token of free(key).slice(0, amount[key]))
            token.owner = child;
      }
      trace.push(result.kind);
    } else if (owner !== "r") {
      const parent = owner.slice(0, owner.lastIndexOf("/"));
      budget.finish();
      for (const token of tokens)
        if (token.owner === owner || token.owner.startsWith(owner + "/"))
          token.owner = parent;
      for (const name of active.keys())
        if (name === owner || name.startsWith(owner + "/")) active.delete(name);
    }
    for (const [name, current] of active) {
      const view = current.snapshot();
      conserved(current);
      for (const key of ["work", "proofSteps"] as const) {
        const own = tokens.filter((t) => t.owner === name && t.key === key);
        const descendants = tokens.filter(
          (t) => t.owner.startsWith(name + "/") && t.key === key,
        );
        assert.equal(view.spent[key], own.filter((t) => t.spent).length);
        assert.equal(view.available[key], own.filter((t) => !t.spent).length);
        assert.equal(view.reserved[key], descendants.length);
      }
    }
  }
  root.finish();
  assert.equal(
    root.snapshot().spent.work,
    tokens.filter((t) => t.key === "work" && t.spent).length,
  );
  assert.equal(
    root.snapshot().spent.proofSteps,
    tokens.filter((t) => t.key === "proofSteps" && t.spent).length,
  );
  conserved(root);
  return { trace, snapshot: root.snapshot() };
}

test("deterministic nested sequences agree with a token-ownership oracle", () => {
  for (let seed = 1; seed <= 16; seed++)
    assert.deepEqual(sequence(seed), sequence(seed));
});
