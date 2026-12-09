import assert from "node:assert/strict";
import { test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { hintPaths } from "../../../src/layout/hints.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { expectProof } from "../../../src/layout/math/proof-context.js";
import { verify } from "../../../src/layout/math/proof.js";
import type { LayoutProblem } from "../../../src/layout/problem.js";
import { compileMeasuredSource } from "../../../src/layout/shadow/compile.js";
import { unsupportedPaths } from "../../../src/layout/shadow/rows.js";
import {
  freezeMeasurement,
  sourceOfMeasurement,
} from "../../../src/layout/shadow/snapshot.js";
import { storage } from "../../../src/layout/shadow/work.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

function fixture(hints: unknown[] = []) {
  return SourceMapSchema.parse({
    format: 3,
    id: "source-proof",
    title: "Source correspondence",
    layers: { default: { label: "Default" } },
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id) => [id, { label: id, layer: "default" }]),
    ),
    edges: {},
    layout: { hints },
    scenarios: [
      {
        id: "story",
        label: "Story",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "b", "c"] }],
      },
    ],
  });
}

function owner() {
  const budget = createBudget(
    {
      counters: {
        work: 15000,
        allocatedSlots: 5000,
        booleanNodes: 500,
        proofSteps: 400,
        admissionSteps: 60,
        arithmetic: 1000,
      },
      storage: 4000,
      maxDimension: 64,
      maxBits: 64,
    },
    createInvocation().invocation,
  );
  return { budget, slots: storage(budget) };
}

const problem: LayoutProblem = {
  nodes: [
    { id: "a", width: 60, height: 36 },
    { id: "b", width: 62, height: 40 },
    { id: "c", width: 60, height: 44 },
  ],
  edges: [],
  groups: [],
  constraints: [],
};

const fixed = (record: object) => ({ ...record, strength: "required" });
const measured = { name: "frozen", measure: () => ({ width: 24, height: 15 }) };

test("all supported kinds match independent leading-edge, centre, gap and rank arithmetic", () => {
  const relation = fixed({
    kind: "relation",
    node: "b",
    side: "right",
    of: "a",
    gap: 40,
    exact: true,
  });
  const map = fixture([
    relation,
    fixed({
      kind: "between",
      node: "b",
      of: ["a", "c"],
      axes: ["x", "y"],
      at: [1, 2],
    }),
    fixed({ kind: "equalSpacing", nodes: ["a", "b", "c"], axis: "x" }),
    fixed({ kind: "align", nodes: ["a", "b"], same: "y", anchor: "start" }),
    fixed({ kind: "sameRank", nodes: ["a", "b", "c"] }),
    fixed({ kind: "pin", node: "a", at: [30, 18] }),
    relation,
    {
      kind: "relation",
      node: "c",
      side: "left",
      of: "a",
      strength: "preferred",
    },
  ]);
  const { budget, slots } = owner();
  const snapshot = freezeMeasurement(
    map,
    problem,
    measured,
    "m",
    undefined,
    slots,
  );
  const firstHint = map.layout?.hints[0];
  if (firstHint?.kind === "relation") firstHint.gap = 41;
  const result = compileMeasuredSource(snapshot, slots);
  assert.throws(() => compileMeasuredSource(snapshot, slots), /already/);
  assert.throws(() => sourceOfMeasurement({ ...snapshot }), /issued/);
  assert.deepEqual(result.preferred, ["layout.hints[7]"]);
  assert.deepEqual(
    result.model.ledger.groups.map(({ id }) => id),
    Array.from({ length: 7 }, (_, i) => `layout.hints[${i}]`),
  );

  // In drawing units x=(0,100,202), y=(0,0,0). Facing gaps 40,40;
  // x centres 30,131,232 and y centres 18,20,22. Both midpoint tests hold.
  const point = [0n, 0n, 6400n, 0n, 12928n, 0n].map((n) => q(n));
  const expected = expectProof(result.scope, "nonempty");
  const valid = verify(
    expected,
    { rule: "membership", scope: result.scope, point },
    budget,
  );
  assert.equal(valid.kind, "checked");
  valid.claim.release();
  const displaced = [...point];
  displaced[3] = q(1n);
  assert.equal(
    verify(
      expected,
      { rule: "membership", scope: result.scope, point: displaced },
      budget,
    ).kind,
    "rejected",
  );
  const rows = result.model.ledger.occurrences;
  assert.equal(rows.length, 12);
  const [first, last] = [rows[0]!, rows.at(-1)!];
  assert.deepEqual(first.row, last.row);
  assert.notEqual(first.id, last.id);
  assert.equal(first.origin, "layout.hints[0]:x:relation");
  assert.equal(last.origin, "layout.hints[6]:x:relation");
  // Independent expansions in source order. Every row is tested so a
  // redundant group cannot hide a missing or malformed predicate.
  const independent = [
    [[1n, 0n, -1n, 0n, 0n, 0n], -6400n, "eq"],
    [[-2n, 0n, 4n, 0n, -2n, 0n], -256n, "eq"],
    [[0n, -2n, 0n, 4n, 0n, -2n], 0n, "eq"],
    [[1n, 0n, -1n, 0n, 0n, 0n], -5888n, "le"],
    [[0n, 0n, 1n, 0n, -1n, 0n], -6016n, "le"],
    [[-1n, 0n, 2n, 0n, -1n, 0n], -128n, "eq"],
    [[0n, -2n, 0n, 2n, 0n, 0n], 0n, "eq"],
    [[0n, -1n, 0n, 1n, 0n, 0n], 0n, "eq"],
    [[0n, -1n, 0n, 0n, 0n, 1n], 0n, "eq"],
    [[2n, 0n, 0n, 0n, 0n, 0n], 0n, "eq"],
    [[0n, 2n, 0n, 0n, 0n, 0n], 0n, "eq"],
    [[1n, 0n, -1n, 0n, 0n, 0n], -6400n, "eq"],
  ] as const;
  assert.deepEqual(
    rows.map(({ row }) => [row.coefficients, row.bound, row.relation]),
    independent.map(([coefficients, bound, relation]) => [
      coefficients.map((value) => q(value)),
      q(bound),
      relation,
    ]),
  );
  slots.release();
  assert.equal(budget.snapshot().storage.live, 0);
});

test("grid and rational pin obligations are separate and unsupported paths are explicit", () => {
  const map = fixture([
    fixed({ kind: "pin", node: "a", at: [30 + 1 / 128, 18] }),
  ]);
  const { budget, slots } = owner();
  const result = compileMeasuredSource(
    freezeMeasurement(map, problem, measured, "pin", undefined, slots),
    slots,
  );
  const point = [q(1n, 2n), q(0n), q(0n), q(0n), q(0n), q(0n)];
  const submission = { rule: "membership", scope: result.scope, point };
  const rational = verify(
    expectProof(result.scope, "rational-nonempty"),
    submission,
    budget,
  );
  assert.equal(rational.kind, "checked");
  assert.deepEqual(
    verify(expectProof(result.scope, "nonempty"), submission, budget),
    { kind: "rejected" },
  );
  rational.claim.release();
  slots.release();
  assert.equal(budget.snapshot().storage.live, 0);
  const unsupported = fixture([
    fixed({ kind: "pin", node: "a", at: [30 + 1 / 256, 18] }),
    fixed({ kind: "free", edge: "e" }),
    fixed({ kind: "side", edge: "e", end: "to", side: "top" }),
  ]);
  unsupported.lanes.left = { label: "Left", layer: "default" };
  assert.deepEqual(unsupportedPaths(unsupported), [
    "lanes",
    "layout.hints[0]",
    "layout.hints[1]",
    "layout.hints[2]",
  ]);
});

test("freezing a retry owns the original occurrence paths through a source subset", () => {
  const source = fixture([
    fixed({ kind: "align", same: "x", nodes: ["a", "c"] }),
  ]);
  const paths = ["layout.hints[3]"];
  Object.defineProperty(source, hintPaths, { value: paths });
  const { budget, slots } = owner();
  try {
    const snapshot = freezeMeasurement(
      source,
      problem,
      measured,
      "retry",
      30,
      slots,
    );
    paths[0] = "layout.hints[0]";
    const { model } = compileMeasuredSource(snapshot, slots);
    assert.equal(model.ledger.groups[0]!.id, "layout.hints[3]");
    assert.equal(model.ledger.occurrences[0]!.id, "layout.hints[3]#0");
  } finally {
    slots.release();
    budget.finish();
  }
});
