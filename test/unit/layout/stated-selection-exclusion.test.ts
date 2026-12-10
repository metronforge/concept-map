import assert from "node:assert/strict";
import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { createScope, originalDomain } from "../../../src/layout/math/scope.js";
import type { AxisModel } from "../../../src/layout/relations/stated-model.js";
import type { RowOrigin } from "../../../src/layout/relations/stated-rows.js";
import {
  verifySelectionExclusion,
  verifySourceExclusion,
} from "../../../src/layout/relations/stated-source-exclusion.js";
import { compileMeasuredSource } from "../../../src/layout/shadow/compile.js";
import { prepareSelectionPredicates } from "../../../src/layout/shadow/selection.js";
import { freezeMeasurement } from "../../../src/layout/shadow/snapshot.js";
import { storage } from "../../../src/layout/shadow/work.js";
import { exactSource } from "./exact-source-fixture.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

function prepare(
  source: ReturnType<typeof exactSource>,
  run: (data: {
    compilation: ReturnType<typeof compileMeasuredSource>;
    selection: NonNullable<
      ReturnType<typeof prepareSelectionPredicates>["entries"][number]["scope"]
    >;
    budget: ReturnType<typeof createBudget>;
  }) => void,
) {
  const budget = createBudget(
    {
      maxBits: 128,
      maxDimension: 24,
      storage: 12000,
      counters: {
        work: 45000,
        allocatedSlots: 32000,
        arithmetic: 10000,
        proofSteps: 10000,
        booleanNodes: 10000,
        admissionSteps: 10000,
      },
    },
    createInvocation().invocation,
  );
  const owner = storage(budget);
  try {
    const problem = buildProblem(source, fontTableMeasurer.measure);
    const compilation = compileMeasuredSource(
      freezeMeasurement(
        source,
        problem,
        fontTableMeasurer,
        "test",
        undefined,
        owner,
      ),
      owner,
    );
    const selections = prepareSelectionPredicates(compilation, budget);
    try {
      const selection = selections.entries[0]!.scope;
      assert(selection);
      run({ compilation, selection, budget });
    } finally {
      selections.release();
    }
  } finally {
    owner.release();
  }
}

const origin = (
  index: number,
  strength: RowOrigin["strength"],
  role: RowOrigin["role"],
): RowOrigin => ({
  path: `layout.hints[${index}]`,
  axis: "x",
  role,
  strength,
  origin: "authored",
  tier: "authored",
});

function proposal(...rows: AxisModel["rows"]): AxisModel {
  return {
    system: {
      variables: ["a", "m", "z"].map((id) => ({ id, size: 60 })),
      anchors: [{ id: "@origin", variable: "a", position: 0 }],
      relations: [],
    },
    rows,
    rowOrigins: [],
    rowIds: [],
    relationOrigins: new Map(),
  };
}

const linear = (
  constant: number,
  ...coefficients: number[]
): AxisModel["rows"][number] => ({
  kind: "linear",
  constant,
  terms: coefficients
    .map((coefficient, i) => ({ variable: ["a", "m", "z"][i]!, coefficient }))
    .filter(({ coefficient }) => coefficient !== 0),
});

test("preferred plus required exact gaps can refute only that selection", () => {
  const source = exactSource(true);
  const gap = source.layout!.hints[3]!;
  assert(gap.kind === "relation");
  source.layout!.hints = [
    { ...gap, exact: true, gap: 32 },
    { ...gap, exact: true, gap: 33, strength: "preferred" },
  ];
  prepare(source, ({ compilation, selection, budget }) => {
    const axis = proposal(linear(5888, -1, 1), linear(5952, -1, 1));
    axis.rowOrigins.push(
      origin(0, "required", "relation"),
      origin(1, "preferred", "relation"),
    );
    const proof = {
      bounds: [q(0n), q(0n)],
      equalities: [q(0n), q(-1n), q(1n)],
    };
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        budget,
        "x",
        axis,
        proof,
      ),
    ).toBe(true);
    expect(verifySourceExclusion(compilation, budget, "x", axis, proof)).toBe(
      false,
    );
    const selected = selection.selection;
    assert(selected.kind === "and" && selected.children[0]!.kind === "atom");
    const row = selected.children[0].occurrence;
    const reindexed = createScope(
      compilation.model,
      selection.domain,
      undefined,
      {
        occurrences: [{ ...row, id: "cumulative-prefix:13" }],
        formula: {
          kind: "and",
          children: [{ kind: "atom", occurrence: "cumulative-prefix:13" }],
        },
      },
    );
    expect(
      verifySelectionExclusion(
        compilation,
        reindexed,
        budget,
        "x",
        axis,
        proof,
      ),
    ).toBe(true);
    const restriction = {
      occurrences: [{ ...row, id: "cumulative-prefix:13" }],
      formula: {
        kind: "and" as const,
        children: [
          { kind: "atom" as const, occurrence: "cumulative-prefix:13" },
        ],
      },
    };
    const branch = createScope(
      compilation.model,
      selection.domain,
      restriction,
    );
    expect(
      verifySelectionExclusion(compilation, branch, budget, "x", axis, proof),
    ).toBe(false);
    const domain = originalDomain(compilation.model.space, {
      kind: "rational",
    });
    const foreignDomain = createScope(
      compilation.model,
      domain,
      undefined,
      restriction,
    );
    expect(
      verifySelectionExclusion(
        compilation,
        foreignDomain,
        budget,
        "x",
        axis,
        proof,
      ),
    ).toBe(false);
    axis.rows[1] = linear(6016, -1, 1);
    const forged = createScope(compilation.model, selection.domain, undefined, {
      occurrences: [{ ...row, row: { ...row.row, bound: q(-6016n) } }],
      formula: {
        kind: "and",
        children: [{ kind: "atom", occurrence: row.id }],
      },
    });
    expect(
      verifySelectionExclusion(compilation, forged, budget, "x", axis, proof),
    ).toBe(false);
    expect(
      verifySelectionExclusion(
        compilation,
        compilation.scope,
        budget,
        "x",
        axis,
        proof,
      ),
    ).toBe(false);
    expect(() =>
      verifySelectionExclusion(
        compilation,
        { ...selection },
        budget,
        "x",
        axis,
        proof,
      ),
    ).toThrow();
  });
});

test("a preferred midpoint is rationally feasible but its original grid is excluded", () => {
  const source = exactSource(false, true);
  const between = source.layout!.hints[2]!;
  assert(between.kind === "between");
  source.layout!.hints[2] = { ...between, axes: ["x"], strength: "preferred" };
  prepare(source, ({ compilation, selection, budget }) => {
    // a = 0, z = 23041, 2m = a + z, hence m = 23041/2 ticks.
    const axis = proposal(
      linear(0, 1),
      linear(23041, 0, 0, 1),
      linear(0, -1, 2, -1),
    );
    axis.rowOrigins.push(
      origin(0, "required", "pin"),
      origin(1, "required", "pin"),
      origin(2, "preferred", "between"),
    );
    const weights = [q(0n), q(1n, 2n), q(1n, 2n), q(1n, 2n)];
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        budget,
        "x",
        axis,
        weights,
      ),
    ).toBe(true);
    expect(
      verifySelectionExclusion(compilation, selection, budget, "x", axis, {
        bounds: [q(0n), q(0n)],
        equalities: weights,
      }),
    ).toBe(false);
    expect(verifySourceExclusion(compilation, budget, "x", axis, weights)).toBe(
      false,
    );
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        budget,
        "y",
        axis,
        weights,
      ),
    ).toBe(false);
    const limited = createBudget(
      {
        maxBits: 128,
        maxDimension: 24,
        storage: 12000,
        counters: {
          work: 45000,
          allocatedSlots: 32000,
          arithmetic: 10000,
          proofSteps: 10000,
        },
      },
      createInvocation().invocation,
    );
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        limited,
        "x",
        axis,
        weights,
      ),
    ).toBe(false);
    expect(limited.snapshot().storage.live).toBe(0);
    expect(limited.snapshot().settledSpent.work).toBeGreaterThan(0);
    axis.rowOrigins[2] = { ...axis.rowOrigins[2]!, origin: "engine" };
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        budget,
        "x",
        axis,
        weights,
      ),
    ).toBe(false);
  });
});

test("mixed proof transport reverses signed equalities with its inequality rows", () => {
  const source = exactSource(true);
  const gap = source.layout!.hints[3]!;
  assert(gap.kind === "relation");
  source.layout!.hints = [
    { ...gap, exact: true, gap: 32 },
    { ...gap, exact: false, gap: 33, strength: "preferred" },
  ];
  prepare(source, ({ compilation, selection, budget }) => {
    const axis = proposal(linear(5888, -1, 1));
    axis.rowOrigins.push(origin(0, "required", "relation"));
    axis.system.relations.push({
      id: "preferred-gap",
      kind: "minimum",
      from: "a",
      to: "m",
      size: "a",
      gap: 33,
    });
    axis.relationOrigins.set(
      "preferred-gap",
      origin(1, "preferred", "relation"),
    );
    // d >= 5952 minus d = 5888 yields 0 >= 64 in the legacy basis.
    // On the original <= rows the signed equality must also be reversed.
    const witness = {
      bounds: [q(0n), q(0n), q(1n)],
      equalities: [q(0n), q(-1n)],
    };
    expect(
      verifySelectionExclusion(
        compilation,
        selection,
        budget,
        "x",
        axis,
        witness,
      ),
    ).toBe(true);
    expect(
      verifySelectionExclusion(compilation, selection, budget, "x", axis, {
        ...witness,
        equalities: [q(0n), q(1n)],
      }),
    ).toBe(false);
    expect(verifySourceExclusion(compilation, budget, "x", axis, witness)).toBe(
      false,
    );
  });
});
