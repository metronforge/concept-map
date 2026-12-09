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

const q = (numerator: bigint) => ({ numerator, denominator: 1n });
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const address = (root: number, path: number[] = []) => ({ root, path });

const space = coordinateSpace({
  id: "original",
  frame: "frozen",
  coordinates: [
    { id: "x", unit: "tick" },
    { id: "y", unit: "tick" },
  ],
});
const domain = originalDomain(space, { kind: "rational" });

function row(id: string, x: bigint, y: bigint, bound: bigint, relation = "le") {
  return {
    id,
    origin: id,
    row: { coefficients: [q(x), q(y)], bound: q(bound), relation },
  };
}

function scopeFor(
  formulas: readonly unknown[],
  occurrences: readonly unknown[],
) {
  return createScope(
    createModel({
      space,
      revisionLabel: "current",
      measurement: "m",
      occurrences,
      groups: formulas.map((formula, i) => ({ id: String(i), formula })),
    }),
    domain,
  );
}

function budget(branchVisits = 20, invocation = createInvocation().invocation) {
  return createBudget(
    {
      counters: {
        branchVisits,
        booleanNodes: 800,
        work: 10000,
        proofSteps: 500,
        admissionSteps: 20,
        arithmetic: 500,
        allocatedSlots: 2000,
      },
      storage: 500,
      maxDimension: 2,
      maxBits: 64,
    },
    invocation,
  );
}

function fixture() {
  const formulas = [
    atom("lower"),
    atom("diagonal"),
    {
      kind: "and",
      children: [
        {
          kind: "or",
          children: [
            atom("x"),
            { kind: "or", children: [atom("y"), atom("same-y")] },
          ],
        },
      ],
    },
  ];
  const occurrences = [
    row("lower", -1n, 0n, -1n),
    row("diagonal", 1n, -1n, 0n, "eq"),
    row("x", 1n, 0n, 0n),
    row("y", 0n, 1n, 0n),
    row("same-y", 0n, 2n, 0n),
  ];
  const root = scopeFor(formulas, occurrences);
  const ledger = root.model.ledger.occurrences;
  const term = (i: number, weight = 1n) => ({
    occurrence: ledger[i],
    weight: q(weight),
  });
  const x = { kind: "linear", terms: [term(0), term(2)] };
  const y = { kind: "linear", terms: [term(0), term(1), term(3)] };
  const sameY = { kind: "linear", terms: [term(0, 2n), term(1, 2n), term(4)] };
  const nested = { kind: "split", address: address(3, [1]), cases: [y, sameY] };
  const tree = { kind: "split", address: address(2, [0]), cases: [x, nested] };
  return { root, tree, x, y, sameY, nested, formulas, occurrences };
}

test("the verifier replays nested complete cross-axis cover against original premises", () => {
  // x>=1 and x=y. Each alternative x<=0, y<=0, 2y<=0 gives 0<=-1 or 0<=-2.
  const { root, tree } = fixture();
  const owner = budget();
  const result = verify(
    expectProof(root, "empty"),
    { scope: root, rule: "logical", tree },
    owner,
  );
  assert.equal(result.kind, "checked");
  const replay = inspectClaim(result.claim);
  assert.equal(replay?.kind, "logical-cover");
  assert.equal(replay.cases.length, 2);
  assert.equal(replay.cases[1]?.scope.model, root.model);
  assert.equal(replay.cases[1]?.scope.selection, root.selection);
  assert.equal(replay.cases[1]?.evidence.kind, "logical-cover");
  assert.equal(owner.snapshot().settledSpent.branchVisits, 4);
  result.claim.release();
  assert.equal(owner.snapshot().storage.live, 0);
});

test("omitted, duplicated or out-of-position exclusions cannot certify the root", () => {
  const { root, tree, x, y, nested } = fixture();
  const expected = expectProof(root, "empty");
  const owner = budget();
  for (const invalid of [
    { ...tree, cases: [x] },
    { ...tree, cases: [x, x] },
    { ...tree, cases: [nested, x] },
    { ...tree, cases: [x, { ...nested, cases: [y, y] }] },
    { ...tree, address: address(2, [0, 1]) },
    { ...tree, cases: [x, nested, nested] },
  ]) {
    assert.deepEqual(
      verify(expected, { scope: root, rule: "logical", tree: invalid }, owner),
      { kind: "rejected" },
    );
  }
  assert.equal(owner.snapshot().storage.live, 0);
});

test("stale premise identities, changed expected scope and exhausted cover never issue a receipt", () => {
  const { root, tree, formulas, occurrences } = fixture();
  const stale = scopeFor(formulas, occurrences);
  assert.deepEqual(
    verify(
      expectProof(stale, "empty"),
      { scope: stale, rule: "logical", tree },
      budget(),
    ),
    { kind: "rejected" },
  );
  const owner = budget(2);
  assert.deepEqual(
    verify(
      expectProof(root, "empty"),
      { scope: root, rule: "logical", tree },
      owner,
    ),
    { kind: "unresolved", reason: "exhausted", resource: "branchVisits" },
  );
  assert.equal(owner.snapshot().settledSpent.branchVisits, 2);
  assert.equal(owner.snapshot().storage.live, 0);
});

test("empty disjunction establishes emptiness only at a conjunctive address", () => {
  const empty = { kind: "or", children: [] };
  const blocked = scopeFor(
    [{ kind: "or", children: [{ kind: "true" }, empty] }],
    [],
  );
  const tree = { kind: "split", address: address(0, [1]), cases: [] };
  assert.equal(
    verify(
      expectProof(blocked, "empty"),
      { scope: blocked, rule: "logical", tree },
      budget(),
    ).kind,
    "rejected",
  );
  const required = scopeFor(
    [{ kind: "and", children: [{ kind: "true" }, empty] }],
    [],
  );
  const result = verify(
    expectProof(required, "empty"),
    { scope: required, rule: "logical", tree },
    budget(),
  );
  assert.equal(result.kind, "checked");
  result.claim.release();
});

test("actual surviving cross-axis point refutes global emptiness from a local failed case", () => {
  const original = scopeFor(
    [
      atom("positive"),
      atom("diagonal"),
      { kind: "or", children: [atom("early"), atom("late")] },
    ],
    [
      row("positive", -1n, 0n, -1n),
      row("diagonal", 1n, -1n, 0n, "eq"),
      row("early", 0n, 1n, 0n),
      row("late", 1n, 0n, 2n, "eq"),
    ],
  );
  const expected = expectProof(original, "empty");
  const occurrence = original.model.ledger.occurrences;
  const local = {
    kind: "linear",
    terms: occurrence
      .slice(0, 3)
      .map((item) => ({ occurrence: item, weight: q(1n) })),
  };
  const tree = { kind: "split", address: address(2), cases: [local] };
  assert.equal(
    verify(expected, { scope: original, rule: "logical", tree }, budget()).kind,
    "rejected",
  );
  assert.equal(
    verify(
      expected,
      {
        scope: original,
        rule: "logical",
        tree: { ...tree, cases: [local, local] },
      },
      budget(),
    ).kind,
    "rejected",
  );
  const witness = verify(
    expectProof(original, "nonempty"),
    { scope: original, rule: "membership", point: [q(2n), q(2n)] },
    budget(),
  );
  assert.equal(witness.kind, "checked");
  witness.claim.release();
});

test("the same checked calculation is permitted independently in overlapping alternatives", () => {
  const original = scopeFor(
    [
      atom("lower"),
      atom("upper"),
      { kind: "or", children: [{ kind: "true" }, { kind: "true" }] },
    ],
    [row("lower", -1n, 0n, -1n), row("upper", 1n, 0n, 0n)],
  );
  const contradiction = {
    kind: "linear",
    terms: original.model.ledger.occurrences.map((occurrence) => ({
      occurrence,
      weight: q(1n),
    })),
  };
  const tree = {
    kind: "split",
    address: address(2),
    cases: [contradiction, contradiction],
  };
  const receipt = verify(
    expectProof(original, "empty"),
    { scope: original, rule: "logical", tree },
    budget(),
  );
  assert.equal(receipt.kind, "checked");
  receipt.claim.release();
});

test("logical cover through the selection root proves only the expected selected scope", () => {
  const root = scopeFor([{ kind: "true" }], []);
  const selected = createScope(root.model, domain, undefined, {
    occurrences: [],
    formula: { kind: "or", children: [{ kind: "false" }, { kind: "false" }] },
  });
  const tree = {
    kind: "split",
    address: address(2),
    cases: [0, 1].map(() => ({ kind: "false", address: address(1, [1]) })),
  };
  const receipt = verify(
    expectProof(selected, "empty"),
    { scope: selected, rule: "logical", tree },
    budget(),
  );
  assert.equal(receipt.kind, "checked");
  assert.equal(
    verify(
      expectProof(root, "empty"),
      { scope: root, rule: "logical", tree },
      budget(),
    ).kind,
    "rejected",
  );
  receipt.claim.release();
});

test("malformed addressed evidence is rejected while a budget observer failure is unresolved", () => {
  const { root, tree } = fixture();
  const expected = expectProof(root, "empty");
  const check = (candidate: unknown, owner = budget()) =>
    verify(expected, { scope: root, rule: "logical", tree: candidate }, owner);
  assert.deepEqual(check({ ...tree, address: address(-1) }), {
    kind: "rejected",
  });
  const throwingAddress = new Proxy(tree, {
    getOwnPropertyDescriptor(target, key) {
      if (key === "address")
        throw new TypeError("unreadable submitted address");
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  assert.deepEqual(check(throwingAddress), { kind: "rejected" });
  let reachedAddress = false;
  const legitimateAddress = new Proxy(tree, {
    getOwnPropertyDescriptor(target, key) {
      if (key === "address") reachedAddress = true;
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  });
  const owner = budget(
    20,
    createInvocation({
      get aborted() {
        if (reachedAddress) throw new TypeError("budget observer failed");
        return false;
      },
    }).invocation,
  );
  assert.deepEqual(check(legitimateAddress, owner), {
    kind: "unresolved",
    reason: "execution-error",
  });
  assert.equal(owner.snapshot().storage.live, 0);
});
