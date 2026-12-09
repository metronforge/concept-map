import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { corresponds } from "../../../src/layout/difference/correspondence.js";
import { prepareDifference } from "../../../src/layout/difference/placement.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { inspectClaim } from "../../../src/layout/math/proof.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";
import { compileMeasuredSource } from "../../../src/layout/shadow/compile.js";
import { freezeMeasurement } from "../../../src/layout/shadow/snapshot.js";
import { storage } from "../../../src/layout/shadow/work.js";

const edits = vi.hoisted(() => ({ active: false }));
vi.mock("../../../src/layout/relations/stated-rows.js", async (original) => {
  const real =
    await original<
      typeof import("../../../src/layout/relations/stated-rows.js")
    >();
  return {
    ...real,
    statedRows(...args: Parameters<typeof real.statedRows>) {
      return real.statedRows(...args).map((item) =>
        item.kind === "difference" && edits.active
          ? {
              ...item,
              relation: { ...item.relation, gap: item.relation.gap + 1 },
            }
          : item,
      );
    },
  };
});

function source(gap = 32) {
  return SourceMapSchema.parse({
    format: 3,
    id: "measured",
    title: "Measured",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "A wide, differently measured B", layer: "main" },
    },
    edges: {},
    direction: "right",
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 18], strength: "required" },
        { kind: "pin", node: "b", at: [350, 18], strength: "required" },
        {
          kind: "relation",
          node: "b",
          side: "right",
          of: "a",
          gap,
          strength: "required",
        },
        {
          kind: "align",
          nodes: ["a", "b"],
          same: "y",
          anchor: "centre",
          strength: "required",
        },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "b"] }],
      },
    ],
  });
}

function compiled(input: ReturnType<typeof source>) {
  const budget = createBudget(
    {
      counters: { work: 15000, allocatedSlots: 5000 },
      storage: 5000,
      maxBits: 100,
      maxDimension: 24,
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  const measured = freezeMeasurement(
    input,
    buildProblem(input, measureLabel),
    fontTableMeasurer,
    "same-text",
    undefined,
    owner,
  );
  return { budget, owner, result: compileMeasuredSource(measured, owner) };
}

test("an issued but wrong source compilation fails independent correspondence", () => {
  const ordinary = compiled(source());
  assert.equal(corresponds(ordinary.result, ordinary.budget), true);
  edits.active = true;
  try {
    const changed = compiled(source());
    assert.equal(corresponds(changed.result, changed.budget), false);
    assert.throws(
      () =>
        corresponds(
          { ...ordinary.result, measurement: changed.result.measurement },
          changed.budget,
        ),
      /Unissued/,
    );
    changed.owner.release();
  } finally {
    edits.active = false;
    ordinary.owner.release();
  }
});

test("a production-ready checked exclusion stays distinct and scoped while the attempt lives", () => {
  const map = source(1000);
  const result = prepareDifference(
    map,
    buildProblem(map, measureLabel),
    fontTableMeasurer,
  );
  assert.equal(result?.kind, "excluded");
  assert.equal(result.claim.expected.proposition, "empty");
  assert.equal(inspectClaim(result.claim)?.kind, "linear");
  result.release();
  assert.equal(inspectClaim(result.claim), undefined);
});

test("measured source node and edge collections cannot be updated through the caller", () => {
  const budget = createBudget(
    {
      counters: { work: 15000, allocatedSlots: 5000 },
      storage: 5000,
      maxBits: 100,
      maxDimension: 24,
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  const parsed = source();
  const withEdge = SourceMapSchema.parse({
    ...parsed,
    edges: { link: { from: "a", to: "b" } },
  });
  const attached = freezeMeasurement(
    withEdge,
    buildProblem(withEdge, measureLabel),
    fontTableMeasurer,
    "same",
    undefined,
    owner,
  );
  delete withEdge.edges.link;

  const withoutEdge = source();
  const bare = freezeMeasurement(
    withoutEdge,
    buildProblem(withoutEdge, measureLabel),
    fontTableMeasurer,
    "same",
    undefined,
    owner,
  );
  delete withoutEdge.nodes.b;
  assert.equal(
    corresponds(compileMeasuredSource(attached, owner), budget),
    false,
  );
  assert.equal(corresponds(compileMeasuredSource(bare, owner), budget), true);
  owner.release();
});
