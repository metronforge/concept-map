import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import { expectProof } from "../../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../../src/layout/math/proof.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const row = (
  id: string,
  relation: "eq" | "le",
  coefficients: ReturnType<typeof q>[],
  bound: ReturnType<typeof q>,
) => ({ id, origin: "source", row: { coefficients, bound, relation } });

function setup(
  occurrences: ReturnType<typeof row>[],
  formula: unknown,
  options: { dimension?: number; grid?: boolean } = {},
) {
  const space = coordinateSpace({
    id: "coords",
    frame: "origin",
    coordinates: Array.from({ length: options.dimension ?? 4 }, (_, i) => ({
      id: String(i),
      unit: "tick",
    })),
  });
  const model = createModel({
    space,
    revisionLabel: "original",
    measurement: "fixture",
    occurrences,
    groups: [{ id: "group", formula }],
  });
  const scope = createScope(
    model,
    originalDomain(
      space,
      options.grid ? { kind: "grid", step: q(1n) } : { kind: "rational" },
    ),
  );
  return { scope, expected: expectProof(scope, "nonempty") };
}

function budget(
  options: {
    arithmetic?: number;
    work?: number;
    maxBits?: number;
    invocation?: ReturnType<typeof createInvocation>["invocation"];
  } = {},
) {
  const {
    arithmetic = 100,
    work = 500,
    maxBits = 128,
    invocation = createInvocation().invocation,
  } = options;
  return createBudget(
    {
      counters: {
        proofSteps: 100,
        work,
        admissionSteps: 100,
        arithmetic,
        allocatedSlots: 100,
        booleanNodes: 100,
      },
      maxBits,
      maxDimension: 10,
      storage: 100,
    },
    invocation,
  );
}

function membership(
  fixture: ReturnType<typeof setup>,
  point: unknown,
  work = budget(),
) {
  return verify(
    fixture.expected,
    { scope: fixture.scope, rule: "membership", point },
    work,
  );
}

const point = [q(2n), q(3n), q(9n), q(11n, 5n)];
const sparse = [
  row("left", "eq", [q(-3n, 2n), q(0n), q(0n), q(0n)], q(-3n)),
  row("right", "le", [q(0n), q(2n, 3n), q(0n), q(0n)], q(2n)),
];

test("dense storage with two nonzero rational coefficients spends eight exact operations", () => {
  const fixture = setup(sparse, {
    kind: "and",
    children: [atom("left"), atom("right")],
  });
  const work = budget({ arithmetic: 8 });
  const verdict = membership(fixture, point, work);
  assert.equal(verdict.kind, "checked");
  // Four original coordinate inputs, two nonzero products/accumulations
  // and two right-hand-side comparisons.
  assert.equal(work.snapshot().settledSpent.arithmetic, 8);
  const evidence = inspectClaim(verdict.claim);
  assert.equal(evidence?.kind, "member");
  assert.deepEqual(evidence.point, point);
  assert.deepEqual(evidence.premises, fixture.scope.model.ledger.occurrences);
  verdict.claim.release();
  assert.equal(work.snapshot().storage.live, 0);
  assert.equal(work.snapshot().settledSpent.arithmetic, 8);
  assert.deepEqual(membership(fixture, [q(2n), q(4n), q(9n), q(0n)]), {
    kind: "rejected",
  });
});

test("zero rows still determine truth and retain tested OR and AND premises", () => {
  const zero = [q(0n), q(0n), q(0n), q(0n)];
  const layers = [
    row("contradiction", "le", zero, q(-1n)),
    row("identity", "eq", zero, q(0n)),
    sparse[0]!,
  ];
  const formula = {
    kind: "or",
    children: [
      atom("contradiction"),
      { kind: "and", children: [atom("identity"), atom("left")] },
    ],
  };
  const fixture = setup(layers, formula);
  const work = budget();
  const checked = membership(fixture, point, work);
  assert.equal(checked.kind, "checked");
  const evidence = inspectClaim(checked.claim);
  assert.equal(evidence?.kind, "member");
  assert.deepEqual(evidence.premises, fixture.scope.model.ledger.occurrences);
  assert.equal(work.snapshot().settledSpent.arithmetic, 8);
  checked.claim.release();

  const impossible = setup(
    [row("constant", "eq", zero, q(1n))],
    atom("constant"),
  );
  assert.deepEqual(membership(impossible, point), { kind: "rejected" });
  const empty = setup([row("identity", "eq", [], q(0n))], atom("identity"), {
    dimension: 0,
  });
  const zeroDim = membership(empty, []);
  assert.equal(zeroDim.kind, "checked");
  zeroDim.claim.release();
});

test("all original coordinates are validated and grid checked even in a zero column", () => {
  const fixture = setup(sparse, {
    kind: "and",
    children: [atom("left"), atom("right")],
  });
  const grid = setup(
    sparse,
    { kind: "and", children: [atom("left"), atom("right")] },
    { grid: true },
  );
  assert.deepEqual(membership(fixture, [q(2n), q(3n), q(9n), q(1n, 0n)]), {
    kind: "rejected",
  });
  assert.deepEqual(membership(fixture, point.slice(0, 3)), {
    kind: "rejected",
  });
  assert.deepEqual(membership(grid, point), { kind: "rejected" });
  const limited = budget({ maxBits: 16 });
  assert.deepEqual(
    membership(fixture, [q(2n), q(3n), q(9n), q(1n << 60n)], limited),
    { kind: "unresolved", reason: "exhausted", resource: "bits" },
  );
  assert.equal(limited.snapshot().storage.live, 0);
});

test("zero rows still charge dense scans and preserve interruption and conservation", () => {
  const zero = [q(0n), q(0n), q(0n), q(0n)];
  const fixture = setup([row("identity", "eq", zero, q(0n))], atom("identity"));
  const complete = budget();
  const accepted = membership(fixture, point, complete);
  assert.equal(accepted.kind, "checked");
  accepted.claim.release();
  const spent = complete.snapshot().settledSpent;
  const limited = budget({ work: spent.work - 1 });
  assert.deepEqual(membership(fixture, point, limited), {
    kind: "unresolved",
    reason: "exhausted",
    resource: "work",
  });
  assert.equal(limited.snapshot().storage.live, 0);
  assert.ok(limited.snapshot().settledSpent.work > 0);

  let interrupt = () => false;
  const control = createInvocation({
    get aborted() {
      return interrupt();
    },
  });
  const observed = budget({ invocation: control.invocation });
  interrupt = () => observed.snapshot().settledSpent.arithmetic === 4;
  assert.deepEqual(membership(fixture, point, observed), {
    kind: "unresolved",
    reason: "cancelled",
  });
  assert.equal(observed.snapshot().settledSpent.arithmetic, 4);
  assert.equal(observed.snapshot().storage.live, 0);
});

test("a later all-zero scan block polls without charging work beyond the stop", () => {
  const dimension = 130;
  const zero = Array.from({ length: dimension }, () => q(0n));
  const fixture = setup(
    [row("identity", "eq", zero, q(0n))],
    atom("identity"),
    { dimension },
  );
  let stop = () => false;
  const control = createInvocation({
    get aborted() {
      return stop();
    },
  });
  const work = createBudget(
    {
      maxBits: 128,
      maxDimension: dimension,
      storage: 200,
      counters: {
        work: 1000,
        arithmetic: 200,
        allocatedSlots: 200,
        proofSteps: 20,
        admissionSteps: 20,
        booleanNodes: 20,
      },
    },
    control.invocation,
  );
  // A zero coordinate reads numerator 0 and denominator 1. Signed-width
  // probing takes one step for 0 and two for 1, before the 64-cell scan.
  const firstBlock = dimension * 3 + 64;
  stop = () => work.snapshot().settledSpent.work >= firstBlock;
  assert.deepEqual(membership(fixture, zero, work), {
    kind: "unresolved",
    reason: "cancelled",
  });
  assert.equal(work.snapshot().settledSpent.work, firstBlock);
  assert.equal(work.snapshot().settledSpent.arithmetic, dimension);
  assert.equal(work.snapshot().storage.live, 0);
});
