import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import {
  createInvocation,
  isCurrentInvocation,
  requireInvocation,
} from "../../../../src/layout/math/invocation.js";

const limits = {
  counters: { work: 5 },
  storage: 0,
  maxDimension: 1,
  maxBits: 1,
};

test("cancellation before work denies new consumption", () => {
  const control = createInvocation();
  control.cancel();
  const budget = createBudget(limits, control.invocation);
  assert.deepEqual(budget.checkpoint(), { kind: "cancelled" });
  assert.deepEqual(budget.charge({ work: 1 }), { kind: "cancelled" });
  assert.deepEqual(budget.reserve({ counters: { work: 1 }, storage: 0 }), {
    kind: "cancelled",
  });
  assert.equal(budget.snapshot().settledSpent.work, 0);
});

test("cancellation between reserve and work does not refund previous work", () => {
  const control = createInvocation();
  const budget = createBudget(limits, control.invocation);
  assert.equal(budget.charge({ work: 2 }).kind, "allowed");
  const result = budget.reserve({ counters: { work: 2 }, storage: 0 });
  if (result.kind !== "allowed") throw new Error("Expected reservation");
  control.cancel();
  assert.deepEqual(result.value.charge({ work: 1 }), { kind: "cancelled" });
  budget.finish();
  result.value.finish();
  assert.equal(budget.snapshot().settledSpent.work, 3);
  assert.equal(budget.snapshot().available.work, 2);
  assert.equal(budget.snapshot().reserved.work, 0);
});

test("external cancellation is latched when observed at a checkpoint", () => {
  const signal = { aborted: false };
  const { invocation } = createInvocation(signal);
  const budget = createBudget(limits, invocation);
  assert.equal(budget.checkpoint().kind, "allowed");
  signal.aborted = true;
  assert.equal(budget.checkpoint().kind, "cancelled");
  signal.aborted = false;
  assert.equal(budget.checkpoint().kind, "cancelled");
});

test("a previous or forged invocation is not the current lifetime", () => {
  const first = createInvocation();
  const next = createInvocation();
  assert.equal(isCurrentInvocation(next.invocation, first.invocation), false);
  assert.equal(isCurrentInvocation(next.invocation, next.invocation), true);
  assert.throws(() => requireInvocation({ ...next.invocation }), TypeError);
  next.cancel();
  assert.equal(isCurrentInvocation(next.invocation, next.invocation), false);
});

test("an invocation has exactly one root allocation, even after finish", () => {
  const { invocation } = createInvocation();
  const root = createBudget(limits, invocation);
  assert.throws(() => createBudget(limits, invocation), /root budget/);
  root.finish();
  assert.throws(() => createBudget(limits, invocation), /root budget/);
  assert.equal(
    createBudget(limits, createInvocation().invocation).checkpoint().kind,
    "allowed",
  );
});

test("a malformed cancellation observation does not authorize work", () => {
  const signal = { aborted: "false" } as unknown as { aborted: boolean };
  const { invocation } = createInvocation(signal);
  const budget = createBudget(limits, invocation);
  assert.throws(
    () => budget.charge({ work: 1 }),
    /Invalid cancellation signal/,
  );
  assert.equal(budget.snapshot().settledSpent.work, 0);
  budget.finish();
});

test("cancelled nested work is settled without restoring spent resources", () => {
  const control = createInvocation();
  const root = createBudget(limits, control.invocation);
  const result = root.reserve({ counters: { work: 4 }, storage: 0 });
  if (result.kind !== "allowed") throw new Error("Expected reservation");
  const nested = result.value.reserve({ counters: { work: 3 }, storage: 0 });
  if (nested.kind !== "allowed") throw new Error("Expected nested reservation");
  assert.equal(nested.value.charge({ work: 2 }).kind, "allowed");
  control.cancel();
  assert.deepEqual(nested.value.charge({ work: 1 }), { kind: "cancelled" });
  assert.deepEqual(result.value.checkpoint(), { kind: "cancelled" });
  root.finish();
  assert.equal(root.snapshot().settledSpent.work, 4);
  assert.equal(root.snapshot().available.work, 1);
  assert.equal(root.snapshot().reserved.work, 0);
  assert.equal(nested.value.snapshot().closed, true);
});

test("reentrant polling latches cancellation before either charge", () => {
  const { invocation } = createInvocation({
    get aborted() {
      assert.deepEqual(budget.charge({ work: 1 }), { kind: "cancelled" });
      return false;
    },
  });
  const budget = createBudget(limits, invocation);
  assert.deepEqual(budget.charge({ work: 1 }), { kind: "cancelled" });
  assert.equal(budget.snapshot().settledSpent.work, 0);
});

test("a throwing observation latches cancellation and preserves prior spending", () => {
  let faulty = false;
  const failure = new Error("poll failed");
  const { invocation } = createInvocation({
    get aborted() {
      if (faulty) throw failure;
      return false;
    },
  });
  const budget = createBudget(limits, invocation);
  assert.equal(budget.charge({ work: 1 }).kind, "allowed");
  faulty = true;
  assert.throws(
    () => budget.checkpoint(),
    (error) => error === failure,
  );
  faulty = false;
  assert.deepEqual(budget.charge({ work: 1 }), { kind: "cancelled" });
  budget.finish();
  assert.equal(budget.snapshot().settledSpent.work, 1);
});

test("a poll cannot grant work after synchronously closing the budget", () => {
  const { invocation } = createInvocation({
    get aborted() {
      budget.finish();
      return false;
    },
  });
  const budget = createBudget(limits, invocation);
  assert.deepEqual(budget.charge({ work: 1 }), { kind: "closed" });
  assert.equal(budget.snapshot().settledSpent.work, 0);
});

test("explicit cancellation during polling survives a false observation", () => {
  const control = createInvocation({
    get aborted() {
      control.cancel();
      return false;
    },
  });
  const budget = createBudget(limits, control.invocation);
  assert.deepEqual(budget.checkpoint(), { kind: "cancelled" });
});
