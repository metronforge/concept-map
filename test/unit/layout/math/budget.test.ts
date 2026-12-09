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
      state.settledSpent[key] + state.reserved[key] + state.available[key],
      state.limit[key],
    );
    assert.ok(state.available[key] >= 0);
    assert.ok(state.settledSpent[key] >= 0);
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
  assert.deepEqual(
    budget.snapshot().settledSpent,
    make().snapshot().settledSpent,
  );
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
  assert.equal(budget.snapshot().settledSpent.work, max);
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

test("rolling back a child preserves its charges and the reservation overhead", () => {
  const root = make({ work: 5 });
  const child = take(root.reserve({ counters: { work: 3 }, storage: 0 }));
  assert.equal(root.snapshot().available.work, 1);
  assert.deepEqual(root.reserve({ counters: { work: 2 }, storage: 0 }), {
    kind: "exhausted",
    resource: "work",
  });
  take(child.charge({ work: 3 }));
  child.finish();
  child.finish();
  assert.equal(root.snapshot().settledSpent.work, 4);
  assert.equal(root.snapshot().available.work, 1);
  assert.deepEqual(child.charge({ work: 1 }), { kind: "closed" });
  take(root.charge({ work: 1 }));
  assert.equal(root.snapshot().settledSpent.work, 5);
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
  assert.equal(root.snapshot().settledSpent.work, 7);
  assert.equal(root.snapshot().available.work, 2);
  assert.equal(root.snapshot().settledSpent.allocatedSlots, 2);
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
  assert.equal(budget.snapshot().settledSpent.allocatedSlots, 6);
  conserved(budget);
});

test("check dimensions and the exact size product before allowing storage", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const budget = make({ allocatedSlots: max }, max, max);
  const before = budget.snapshot();
  assert.deepEqual(budget.allocateCells(0xffff_ffff, 0xffff_ffff), {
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
  assert.equal(smaller.snapshot().settledSpent.allocatedSlots, 12);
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
  assert.equal(budget.snapshot().settledSpent.arithmetic, 0);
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
      assert.equal(
        result.kind === "allowed",
        grant && free("work").length > amount.work,
      );
      if (result.kind === "allowed") {
        free("work")[0].spent = true;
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
        assert.equal(view.settledSpent[key], own.filter((t) => t.spent).length);
        assert.equal(view.available[key], own.filter((t) => !t.spent).length);
        assert.equal(view.reserved[key], descendants.length);
      }
    }
  }
  root.finish();
  assert.equal(
    root.snapshot().settledSpent.work,
    tokens.filter((t) => t.key === "work" && t.spent).length,
  );
  assert.equal(
    root.snapshot().settledSpent.proofSteps,
    tokens.filter((t) => t.key === "proofSteps" && t.spent).length,
  );
  conserved(root);
  return { trace, snapshot: root.snapshot() };
}

test("deterministic nested sequences agree with a token-ownership oracle", () => {
  for (let seed = 1; seed <= 16; seed++)
    assert.deepEqual(sequence(seed), sequence(seed));
});

test("empty reservations cannot create an uncharged chain", () => {
  const root = make({ work: 1 });
  const child = take(root.reserve({ counters: {}, storage: 0 }));
  const denial = { kind: "exhausted", resource: "work" };
  assert.deepEqual(child.reserve({ counters: {}, storage: 0 }), denial);
  child.finish();
  assert.deepEqual(root.reserve({ counters: {}, storage: 0 }), denial);
  assert.equal(root.snapshot().settledSpent.work, 1);
});

test("interleaved sibling settlement conserves maximal counters and active spend", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const root = make({ work: max, proofSteps: max });
  assert.deepEqual(root.reserve({ counters: { work: max }, storage: 0 }), {
    kind: "exhausted",
    resource: "work",
  });
  const left = take(
    root.reserve({
      counters: { work: max - 3, proofSteps: max - 1 },
      storage: 0,
    }),
  );
  const right = take(
    root.reserve({ counters: { work: 1, proofSteps: 1 }, storage: 0 }),
  );
  take(right.charge({ work: 1, proofSteps: 1 }));
  const child = take(
    left.reserve({
      counters: { work: max - 4, proofSteps: max - 1 },
      storage: 0,
    }),
  );
  take(child.charge({ work: max - 4, proofSteps: max - 1 }));
  const unsettled = root.snapshot();
  assert.equal(unsettled.settledSpent.work, 2);
  assert.equal(unsettled.reserved.work, max - 2);
  assert.equal(unsettled.available.work, 0);
  right.finish();
  root.finish();
  left.finish();
  child.finish();
  assert.equal(root.snapshot().settledSpent.work, max);
  assert.equal(root.snapshot().settledSpent.proofSteps, max);
  assert.equal(root.snapshot().reserved.work, 0);
  [root, left, right, child].forEach(conserved);
});

test("generic charges cannot bypass arithmetic and storage admission", () => {
  const budget = make();
  const before = budget.snapshot();
  for (const amount of [
    { work: 1, arithmetic: 1 },
    { work: 1, allocatedSlots: 1 },
  ]) {
    assert.throws(() => budget.charge(amount), /dedicated/);
  }
  assert.deepEqual(budget.snapshot(), before);
});

test("flat arrays must fit JavaScript length even with sufficient logical capacity", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const budget = make({ allocatedSlots: max }, max, max);
  const before = budget.snapshot();
  assert.deepEqual(budget.allocateCells(65536, 65536), {
    kind: "exhausted",
    resource: "dimension",
  });
  assert.deepEqual(budget.checkDimension(max), {
    kind: "exhausted",
    resource: "dimension",
  });
  assert.deepEqual(budget.snapshot(), before);
});

test("paid lease cells clear on explicit release and ancestor settlement", () => {
  const root = make({ work: 2, allocatedSlots: 4 }, 4);
  const child = take(
    root.reserve({ counters: { allocatedSlots: 3 }, storage: 3 }),
  );
  const lease = take(child.allocate(1));
  const payload = Object.freeze({ id: "leased" });
  const read = lease.hold(payload);
  assert.equal(read(), payload);
  assert.throws(() => lease.hold(payload), TypeError);
  assert.equal(lease.release(), true);
  assert.equal(read(), undefined);
  const outstanding = take(child.allocate(1));
  const readOutstanding = outstanding.hold(payload);
  assert.equal(readOutstanding(), payload);
  root.finish();
  assert.equal(readOutstanding(), undefined);
  assert.equal(outstanding.release(), false);
  assert.equal(root.snapshot().storage.live, 0);
  assert.equal(root.snapshot().settledSpent.allocatedSlots, 2);
  assert.equal(root.snapshot().settledSpent.work, 1);
});

test("arithmetic-only admission keeps bit precedence and reservation conservation", () => {
  const max = Number.MAX_SAFE_INTEGER;
  const root = make({ work: 1, arithmetic: max }, 0, 8);
  const child = take(
    root.reserve({ counters: { arithmetic: max - 1 }, storage: 0 }),
  );
  take(root.arithmetic(8, 8n, 1));
  const full = root.snapshot();
  take(root.arithmetic(8, 8n, 0));
  assert.deepEqual(root.arithmetic(1, 9n, 0), {
    kind: "exhausted",
    resource: "bits",
  });
  assert.deepEqual(root.arithmetic(9, 1n, 1), {
    kind: "exhausted",
    resource: "bits",
  });
  assert.deepEqual(root.arithmetic(8, 8n, 1), {
    kind: "exhausted",
    resource: "arithmetic",
  });
  assert.deepEqual(root.snapshot(), full);
  take(child.arithmetic(8, 8n, max - 1));
  child.finish();
  assert.equal(root.snapshot().settledSpent.arithmetic, max);
  assert.equal(root.snapshot().reserved.arithmetic, 0);
  assert.equal(root.snapshot().settledSpent.work, 1);
  conserved(root);
});

test("arithmetic observes settlement, cancellation and closure before debiting", () => {
  let polls = 0;
  let action = () => {};
  const { invocation, cancel } = createInvocation({
    get aborted() {
      polls++;
      action();
      return false;
    },
  });
  const root = createBudget(
    {
      counters: { work: 1, arithmetic: 2 },
      storage: 0,
      maxDimension: 1,
      maxBits: 8,
    },
    invocation,
  );
  const child = take(root.reserve({ counters: { arithmetic: 2 }, storage: 0 }));
  take(child.arithmetic(8, 8n, 1));
  action = child.finish;
  take(root.arithmetic(8, 8n, 1));
  assert.equal(root.snapshot().settledSpent.arithmetic, 2);
  assert.equal(root.snapshot().reserved.arithmetic, 0);
  assert.equal(polls, 3);

  action = cancel;
  assert.deepEqual(root.arithmetic(9, 9n, 0), { kind: "cancelled" });
  assert.equal(polls, 4);
  root.finish();
  assert.deepEqual(root.arithmetic(9, 9n, 0), { kind: "closed" });
  assert.equal(polls, 4);
  assert.throws(() => root.arithmetic(-1, 0n, 0), RangeError);
  assert.equal(root.snapshot().settledSpent.arithmetic, 2);
  conserved(root);
});
