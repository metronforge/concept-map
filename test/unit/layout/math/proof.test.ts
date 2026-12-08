import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import { expectProof } from "../../../../src/layout/math/proof-context.js";
import {
  admitClaim,
  claimEvidenceState,
  inspectClaim,
  verify,
} from "../../../../src/layout/math/proof.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";

const n = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const space = coordinateSpace({
  id: "one",
  frame: "origin",
  coordinates: [{ id: "x", unit: "tick" }],
});
const rational = originalDomain(space, { kind: "rational" });
const grid = originalDomain(space, { kind: "grid", step: n(1n) });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const row = (
  id: string,
  coefficient: bigint,
  bound: bigint,
  relation = "eq",
) => ({
  id,
  origin: "fixture",
  row: { relation, coefficients: [n(coefficient)], bound: n(bound) },
});
const model = (occurrences: unknown[], formula: unknown) =>
  createModel({
    space,
    revisionLabel: "same label",
    measurement: "geometry",
    occurrences,
    groups: [{ id: "group", formula }],
  });
const inv = () => createInvocation().invocation;
function budget(proofSteps = 200, invocation = inv()) {
  return createBudget(
    {
      counters: {
        proofSteps,
        work: 1000,
        admissionSteps: 30,
        arithmetic: 100,
        allocatedSlots: 100,
        booleanNodes: 200,
        branchVisits: 20,
      },
      maxBits: 128,
      maxDimension: 10,
      storage: 20,
    },
    invocation,
  );
}

test("independent expectation rejects valid evidence for another equal-label model", () => {
  const a = createScope(model([row("same", 1n, 0n)], atom("same")), rational);
  const b = createScope(model([row("same", 1n, 1n)], atom("same")), rational);
  const expected = expectProof(a, "nonempty");
  assert.deepEqual(
    verify(
      expected,
      { scope: b, rule: "membership", point: [n(1n)] },
      budget(),
    ),
    { kind: "rejected" },
  );
  assert.deepEqual(
    verify(
      expected,
      { scope: a, rule: "membership", point: [n(1n)] },
      budget(),
    ),
    { kind: "rejected" },
  );
  assert.equal(
    verify(expected, { scope: a, rule: "membership", point: [n(0n)] }, budget())
      .kind,
    "checked",
  );
  assert.throws(() => verify({ ...expected }, null, budget()), /Unissued/);
});

test("linear proof checks signs, premises and exact cancellation", () => {
  // x<=0 and -x<=-1 imply 0<=-1. Distinct models reuse the same row names.
  const m = model([row("lo", -1n, -1n, "le"), row("hi", 1n, 0n, "le")], {
    kind: "and",
    children: [atom("lo"), atom("hi")],
  });
  const scope = createScope(m, rational);
  const expected = expectProof(scope, "empty");
  const [lo, hi] = m.ledger.occurrences;
  const terms = [
    { occurrence: lo, weight: n(1n, 2n) },
    { occurrence: hi, weight: n(1n, 2n) },
  ];
  assert.equal(
    verify(expected, { scope, rule: "linear", terms }, budget()).kind,
    "checked",
  );
  for (const altered of [
    [terms[0]],
    [{ occurrence: lo, weight: n(-1n) }, terms[1]],
    [{ occurrence: { ...lo }, weight: n(1n, 2n) }, terms[1]],
  ]) {
    assert.equal(
      verify(expected, { scope, rule: "linear", terms: altered }, budget())
        .kind,
      "rejected",
    );
  }
});

test("global exclusion requires all alternatives of the actual mandatory OR", () => {
  // Each of these overlapping alternatives contradicts x=0.
  const m = model([row("a", 1n, -1n, "le"), row("b", 1n, -2n, "le")], {
    kind: "or",
    children: [atom("a"), atom("b")],
  });
  const selection = {
    occurrences: [row("zero", 1n, 0n)],
    formula: atom("zero"),
  };
  const scope = createScope(m, rational, undefined, selection);
  if (scope.selection.kind !== "atom") throw new Error("Expected test atom");
  const equality = { occurrence: scope.selection.occurrence, weight: n(-1n) };
  const cases = m.ledger.occurrences.map((occurrence) => [
    { occurrence, weight: n(1n) },
    equality,
  ]);
  const expected = expectProof(scope, "empty");
  const proof = { scope, rule: "cover", group: m.ledger.groups[0], cases };
  assert.equal(verify(expected, proof, budget()).kind, "checked");
  assert.equal(
    verify(expected, { ...proof, cases: [cases[0]] }, budget()).kind,
    "rejected",
  );
  assert.equal(
    verify(expected, { ...proof, cases: [...cases].reverse() }, budget()).kind,
    "rejected",
  );
  assert.equal(
    verify(expected, { scope, rule: "linear", terms: cases[0] }, budget()).kind,
    "rejected",
  );
  const global = createScope(m, rational);
  assert.equal(
    verify(expectProof(global, "empty"), { ...proof, scope: global }, budget())
      .kind,
    "rejected",
  );
  assert.equal(
    verify(
      expectProof(global, "nonempty"),
      { scope: global, rule: "membership", point: [n(-1n)] },
      budget(),
    ).kind,
    "checked",
  );
});

test("grid-only needs both exclusion and rational feasibility in the same scope", () => {
  const m = model([row("half", 2n, 1n)], atom("half"));
  const scope = createScope(m, grid);
  const expected = expectProof(scope, "grid-only");
  const proof = {
    scope,
    rule: "grid-divisibility",
    certificate: { occurrence: m.ledger.occurrences[0], weight: n(1n, 2n) },
  };
  assert.equal(
    verify(expected, { ...proof, rationalPoint: [n(1n, 2n)] }, budget()).kind,
    "checked",
  );
  assert.equal(
    verify(expected, { ...proof, rationalPoint: [n(0n)] }, budget()).kind,
    "rejected",
  );
  assert.equal(
    verify(expectProof(scope, "empty"), proof, budget()).kind,
    "checked",
  );
  assert.equal(
    verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point: [n(1n, 2n)] },
      budget(),
    ).kind,
    "rejected",
  );
  const base = createScope(m, rational);
  assert.equal(
    verify(expectProof(base, "empty"), { ...proof, scope: base }, budget())
      .kind,
    "rejected",
  );
});

test("exhausted or unsupported verification leaves earlier checked receipts intact", () => {
  const scope = createScope(model([], { kind: "and", children: [] }), rational);
  const expected = expectProof(scope, "nonempty");
  const proof = { scope, rule: "membership", point: [n(-9n, 7n)] };
  const checked = verify(expected, proof, budget());
  if (checked.kind !== "checked") throw new Error("Expected checked receipt");
  const capped = budget(1);
  assert.deepEqual(verify(expected, proof, capped), {
    kind: "unresolved",
    reason: "exhausted",
    resource: "proofSteps",
  });
  assert.equal(capped.snapshot().storage.live, 0);
  assert.deepEqual(verify(expected, { scope, rule: "unknown" }, budget()), {
    kind: "unresolved",
    reason: "unsupported",
  });
  assert.equal(
    admitClaim(expectProof(scope, "nonempty"), checked.claim, budget()).kind,
    "checked",
  );
  assert.equal(
    admitClaim(expected, { ...checked.claim }, budget()).kind,
    "rejected",
  );
  assert.equal(
    admitClaim(
      expectProof(createScope(scope.model, rational), "nonempty"),
      checked.claim,
      budget(),
    ).kind,
    "rejected",
  );
});

test("adapter failure after allocation is unfinished execution, with no live lease left", () => {
  const scope = createScope(model([], { kind: "true" }), rational);
  const expected = expectProof(scope, "nonempty");
  const proof = { scope, rule: "membership", point: [n(0n)] };
  const { invocation } = createInvocation({
    get aborted() {
      if (resources.snapshot().storage.live > 0)
        throw new TypeError("poll failed");
      return false;
    },
  });
  const resources = budget(200, invocation);
  assert.deepEqual(verify(expected, proof, resources), {
    kind: "unresolved",
    reason: "execution-error",
  });
  assert.equal(resources.snapshot().storage.live, 0);
  assert.equal(resources.snapshot().settledSpent.allocatedSlots, 1);
  assert.deepEqual(verify(expected, proof, resources), {
    kind: "unresolved",
    reason: "cancelled",
  });
});

test("deep formulas are limited by explicit live storage and preserve settled spend", () => {
  let formula: unknown = { kind: "true" };
  for (let i = 0; i < 1000; i++) formula = { kind: "and", children: [formula] };
  const scope = createScope(model([], formula), rational);
  const resources = budget();
  assert.deepEqual(
    verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point: [n(0n)] },
      resources,
    ),
    { kind: "unresolved", reason: "exhausted", resource: "storage" },
  );
  assert.equal(resources.snapshot().storage.live, 0);
  assert.equal(resources.snapshot().settledSpent.allocatedSlots, 20);
});

test("receipt owns the exact evaluated point and premises, then expires on release or close", () => {
  const m = model([row("one", 1n, 1n)], atom("one"));
  const scope = createScope(m, rational);
  const expected = expectProof(scope, "nonempty");
  const submitted = n(2n, 2n);
  let reads = 0;
  const input = new Proxy(submitted, {
    getOwnPropertyDescriptor(target, key) {
      if (key === "numerator") reads++;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  const resources = budget();
  const result = verify(
    expected,
    { scope, rule: "membership", point: [input] },
    resources,
  );
  if (result.kind !== "checked") throw new Error("Expected membership");
  submitted.numerator = 0n;
  const evidence = inspectClaim(result.claim);
  assert.deepEqual(evidence, {
    kind: "member",
    point: [n(1n)],
    premises: [m.ledger.occurrences[0]],
  });
  assert.equal(reads, 1);
  assert.ok(evidence?.kind === "member" && Object.isFrozen(evidence.point[0]));
  assert.equal(inspectClaim({ ...result.claim }), undefined);
  assert.ok(resources.snapshot().storage.live > 0);
  assert.equal(result.claim.release(), true);
  assert.equal(result.claim.release(), false);
  assert.equal(resources.snapshot().storage.live, 0);
  assert.equal(admitClaim(expected, result.claim, budget()).kind, "rejected");
  const owned = verify(
    expected,
    { scope, rule: "membership", point: [n(1n)] },
    resources,
  );
  if (owned.kind !== "checked") throw new Error("Expected membership");
  resources.finish();
  assert.equal(inspectClaim(owned.claim), undefined);
  assert.deepEqual(claimEvidenceState(owned.claim), {
    kind: "unavailable",
    reason: "budget-closed",
  });
  assert.equal(owned.claim.expected, expected);
  assert.equal(admitClaim(expected, owned.claim, budget()).kind, "rejected");
  assert.deepEqual(claimEvidenceState(result.claim), {
    kind: "unavailable",
    reason: "released",
  });
});

test("grid exclusion stays live on invalid, exhausted, or externally interrupted rational replay", () => {
  const m = model([row("half", 2n, 1n)], atom("half"));
  const scope = createScope(m, grid);
  const expected = expectProof(scope, "grid-only");
  const proof = {
    scope,
    rule: "grid-divisibility",
    certificate: {
      occurrence: m.ledger.occurrences[0],
      weight: n(1n, 2n),
    },
    rationalPoint: [n(1n, 2n)],
  };
  for (const [resources, submission] of [
    [budget(1), proof],
    [budget(), { ...proof, rationalPoint: [n(0n)] }],
    [
      budget(),
      new Proxy(proof, {
        getOwnPropertyDescriptor(target, key) {
          if (key === "rationalPoint") throw new Error("interrupted read");
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      }),
    ],
  ] as const) {
    const result = verify(expected, submission, resources);
    if (result.kind === "checked" || result.partial?.kind !== "live")
      throw new Error("Expected partial grid exclusion");
    assert.equal(result.unfinished, expected);
    assert.equal(result.partial.claim.expected.scope, scope);
    assert.equal(result.partial.claim.expected.proposition, "empty");
    assert.equal(inspectClaim(result.partial.claim)?.kind, "grid-exclusion");
    assert.equal(
      admitClaim(expected, result.partial.claim, budget()).kind,
      "rejected",
    );
    assert.equal(result.partial.claim.release(), true);
    assert.equal(resources.snapshot().storage.live, 0);
  }
});

test("cancellation at every replay poll preserves a completed grid claim across the transition", () => {
  const m = model([row("half", 2n, 1n)], atom("half"));
  const scope = createScope(m, grid);
  const expected = expectProof(scope, "grid-only");
  const raw = {
    scope,
    rule: "grid-divisibility",
    certificate: {
      occurrence: m.ledger.occurrences[0],
      weight: n(1n, 2n),
    },
    rationalPoint: [n(1n, 2n)],
  };
  let boundary = 0;
  let total = 0;
  const proof = new Proxy(raw, {
    getOwnPropertyDescriptor(target, key) {
      if (key === "rationalPoint" && boundary === 0) boundary = total;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  const run = (observe: () => boolean, submission = raw) =>
    verify(
      expected,
      submission,
      budget(
        200,
        createInvocation({
          get aborted() {
            return observe();
          },
        }).invocation,
      ),
    );
  const complete = run(() => {
    total++;
    return false;
  }, proof);
  if (complete.kind !== "checked") throw new Error("Expected a combined claim");
  const evidence = inspectClaim(complete.claim);
  assert.ok(evidence?.kind === "grid-only");
  assert.equal(evidence.rational.expected.proposition, "rational-nonempty");
  complete.claim.release();
  let seenPartial = false;
  let seenNone = false;
  for (let stop = 1; stop <= total; stop++) {
    let polls = 0;
    const interrupted = run(() => ++polls === stop);
    if (interrupted.kind !== "unresolved")
      throw new Error("Expected cancellation");
    assert.equal(interrupted.reason, "cancelled");
    if (stop > boundary) assert.ok(interrupted.partial);
    if (interrupted.partial?.kind === "live") {
      seenPartial = true;
      assert.equal(
        inspectClaim(interrupted.partial.claim)?.kind,
        "grid-exclusion",
      );
      interrupted.partial.claim.release();
    } else {
      seenNone = true;
      assert.equal(seenPartial, false);
    }
  }
  assert.ok(seenNone && seenPartial && boundary > 0);
});

test("cancellation from the last descriptor read cannot publish an empty-cover receipt", () => {
  const m = model([], { kind: "or", children: [] });
  const scope = createScope(m, rational);
  const control = createInvocation();
  const cases = new Proxy([], {
    getOwnPropertyDescriptor(target, key) {
      if (key === "length") control.cancel();
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  const resources = budget(200, control.invocation);
  assert.deepEqual(
    verify(
      expectProof(scope, "empty"),
      { scope, rule: "cover", group: m.ledger.groups[0], cases },
      resources,
    ),
    { kind: "unresolved", reason: "cancelled" },
  );
  assert.equal(resources.snapshot().storage.live, 0);
  assert.ok(resources.snapshot().settledSpent.allocatedSlots > 0);
});

test.each(["descriptor", "observer"])(
  "closure from %s during rational replay exposes history only",
  (source) => {
    const m = model([row("half", 2n, 1n)], atom("half"));
    const scope = createScope(m, grid);
    const expected = expectProof(scope, "grid-only");
    let readingRational = false;
    const control = createInvocation({
      get aborted() {
        if (readingRational && source === "observer") resources.finish();
        return false;
      },
    });
    const resources = budget(200, control.invocation);
    const proof = new Proxy(
      {
        scope,
        rule: "grid-divisibility",
        certificate: { occurrence: m.ledger.occurrences[0], weight: n(1n, 2n) },
        rationalPoint: [n(1n, 2n)],
      },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === "rationalPoint") {
            readingRational = true;
            if (source === "descriptor") resources.finish();
          }
          return Reflect.getOwnPropertyDescriptor(target, key);
        },
      },
    );
    const result = verify(expected, proof, resources);
    assert.equal(result.kind, "unresolved");
    if (result.kind !== "unresolved") throw new Error("Expected closed budget");
    assert.equal(result.reason, "closed");
    assert.equal(result.unfinished, expected);
    assert.equal(result.partial?.kind, "historical");
    if (result.partial?.kind !== "historical")
      throw new Error("Expected history");
    assert.equal(result.partial.expected.scope, scope);
    assert.equal(result.partial.expected.proposition, "empty");
    assert.equal(result.partial.evidence, "budget-closed");
    assert.equal(resources.snapshot().storage.live, 0);
    assert.ok(resources.snapshot().settledSpent.allocatedSlots > 0);
  },
);
