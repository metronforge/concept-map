import assert from "node:assert/strict";
import { test } from "vitest";
import {
  account,
  budgetedArithmetic,
} from "../../../../src/layout/math/affine-account.js";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

function fixture(maxBits: number, aborted = () => false) {
  const { invocation } = createInvocation({
    get aborted() {
      return aborted();
    },
  });
  const budget = createBudget(
    {
      storage: 0,
      maxBits,
      maxDimension: 256,
      counters: { work: 1000, arithmetic: 1000 },
    },
    invocation,
  );
  const { dot } = budgetedArithmetic(budget);
  assert.ok(dot);
  return { budget, dot };
}

test("trusted exact dot products skip zero factors but check active terms", () => {
  const { dot } = fixture(16);
  const huge = q(1n << 100n);
  assert.deepEqual(
    account(() =>
      dot(
        [q(-3n, 5n), huge, q(0n), q(3n, 7n)],
        [q(5n, 2n), q(0n), huge, q(7n, 9n)],
      ),
    ),
    q(-7n, 6n),
  );
  assert.deepEqual(
    account(() => dot([huge], [q(1n)])),
    {
      kind: "exhausted",
      resource: "bits",
    },
  );
});

test("a later zero scan block observes cancellation without refunding the first", () => {
  const { budget, dot } = fixture(
    16,
    () => budget.snapshot().settledSpent.work >= 64,
  );
  const zeros = Array.from({ length: 129 }, () => q(0n));
  assert.deepEqual(
    account(() => dot(zeros, zeros)),
    { kind: "cancelled" },
  );
  const { settledSpent } = budget.snapshot();
  assert.equal(settledSpent.work, 64);
  assert.equal(settledSpent.arithmetic, 0);
});
