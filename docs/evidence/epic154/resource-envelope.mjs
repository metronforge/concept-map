import assert from "node:assert/strict";
import { availableParallelism } from "node:os";
import { performance } from "node:perf_hooks";
import { affineFeasibility } from "../../../dist/layout/math/affine-feasibility.js";
import { reduceAffine } from "../../../dist/layout/math/affine-reduction.js";
import { createBudget } from "../../../dist/layout/math/budget.js";
import { createInvocation } from "../../../dist/layout/math/invocation.js";
import { createModel } from "../../../dist/layout/math/ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../dist/layout/math/scope.js";
import { coordinateSpace } from "../../../dist/layout/math/values.js";
import { solveRelations } from "../../../dist/layout/relations/solve.js";

const q = (numerator) => ({ numerator, denominator: 1n });
const row = (n, coefficients, bound = 0n, relation = "eq") => ({
  relation,
  coefficients: Array.from({ length: n }, (_, axis) => q(coefficients(axis))),
  bound: q(bound),
});

function fixture(
  name,
  dimension,
  rank,
  rows,
  limits = {},
  alternative = false,
) {
  const space = coordinateSpace({
    id: name,
    frame: "original",
    coordinates: Array.from({ length: dimension }, (_, i) => ({
      id: String(i),
      unit: "tick",
    })),
  });
  const occurrences = rows.map((row, i) => ({
    id: String(i),
    origin: String(i),
    row,
  }));
  const model = createModel({
    revisionLabel: name,
    measurement: "controlled",
    space,
    occurrences,
    groups: [
      {
        id: "facts",
        formula: {
          kind: alternative ? "or" : "and",
          children: occurrences.map(({ id }) => ({
            kind: "atom",
            occurrence: id,
          })),
        },
      },
    ],
  });
  const scope = createScope(model, originalDomain(space, { kind: "rational" }));
  return { name, dimension, rank, rows, limits, scope, alternative };
}

function dense(
  dimension,
  rank,
  limits = {},
  name = `dense-${dimension}-${rank}`,
) {
  // The first rank columns form I + J, with determinant rank + 1.
  const equations = Array.from({ length: rank }, (_, i) =>
    row(dimension, (j) => (i === j ? 2n : 1n)),
  );
  return fixture(
    name,
    dimension,
    rank,
    [
      ...equations,
      ...[-1n, 1n].map((sign) =>
        row(
          dimension,
          (axis) => (axis === dimension - 1 ? sign : 0n),
          2n,
          "le",
        ),
      ),
    ],
    limits,
  );
}

function sparse(dimension, connected) {
  // A forest of pair differences has one independent row per edge.
  const rank = connected ? dimension - 1 : dimension / 2;
  const equations = Array.from({ length: rank }, (_, i) => {
    const left = connected ? i : i * 2;
    return row(dimension, (axis) =>
      axis === left ? 1n : axis === left + 1 ? -1n : 0n,
    );
  });
  return fixture(
    connected ? "sparse-chain" : "sparse-disconnected",
    dimension,
    rank,
    equations,
  );
}

function growth(dimension, limits = {}, name = "growth") {
  // x_i - 257*x_(i+1) = 1, final x = 1. Triangular, full rank.
  const rows = Array.from({ length: dimension }, (_, i) =>
    row(
      dimension,
      (axis) => (axis === i ? 1n : axis === i + 1 ? -257n : 0n),
      1n,
    ),
  );
  return fixture(name, dimension, dimension, rows, limits);
}

// Independent check: rows are integral; clear witness denominators by product.
function checkPoint(point, rows) {
  const factor = point.reduce(
    (product, { denominator }) => product * denominator,
    1n,
  );
  for (const { relation, coefficients, bound } of rows) {
    const left = point.reduce(
      (sum, { numerator, denominator }, i) =>
        sum + coefficients[i].numerator * numerator * (factor / denominator),
      0n,
    );
    const right = bound.numerator * factor;
    assert.ok(relation === "eq" ? left === right : left <= right);
  }
}

const zero = {
  settledSpent: { arithmetic: 0, work: 0, allocatedSlots: 0, booleanNodes: 0 },
};

function measure(budget, before, run) {
  const start = performance.now();
  const result = run();
  const elapsedMs = performance.now() - start;
  const after = budget.snapshot();
  const charge = Object.fromEntries(
    Object.entries(before.settledSpent).map(([key, value]) => [
      key,
      after.settledSpent[key] - value,
    ]),
  );
  const { kind, resource, reason } = result;
  return {
    result,
    peak: after.storage.peakCommitted,
    stats: {
      kind,
      resource,
      reason,
      elapsedMs,
      ...charge,
      live: after.storage.live,
    },
  };
}

function sample({ name, scope, dimension, rank, rows, limits, alternative }) {
  const budget = createBudget(
    {
      maxDimension: 128,
      maxBits: 2048,
      storage: 100_000,
      counters: {
        work: 5_000_000,
        arithmetic: 1_000_000,
        allocatedSlots: 1_000_000,
        booleanNodes: 10_000,
      },
      ...limits,
    },
    createInvocation().invocation,
  );
  const reduced = measure(budget, zero, () => reduceAffine(scope, budget));
  if (name === "growth-bit-cap") {
    assert.equal(reduced.result.kind, "exhausted");
    assert.equal(reduced.result.resource, "bits");
  } else if (name === "storage-cap") {
    assert.equal(reduced.result.kind, "exhausted");
    assert.equal(reduced.result.resource, "storage");
  } else {
    assert.equal(reduced.result.kind, "view");
  }
  let cold;
  let repeat;
  let width;
  if (reduced.result.kind === "view") {
    const { view } = reduced.result;
    assert.equal(view.kernel.length, dimension - rank);
    cold = measure(budget, budget.snapshot(), () => affineFeasibility(view));
    if (alternative) {
      assert.equal(cold.result.kind, "unsupported");
      assert.equal(cold.result.reason, "residual-formula");
    } else {
      assert.equal(cold.result.kind, "point-candidate");
    }
    if (cold.result.kind === "point-candidate") {
      checkPoint(cold.result.point, rows);
      width = cold.result.point.reduce(
        (maximum, value) =>
          Math.max(maximum, value.numerator.toString(2).length),
        0,
      );
      cold.result.release();
      repeat = measure(budget, budget.snapshot(), () =>
        affineFeasibility(view),
      );
      assert.equal(repeat.result.kind, "point-candidate");
      assert.deepEqual(repeat.result.point, cold.result.point);
      // Each projected row has one dot-and-negate per free direction and
      // a dot, negate and add for its bound. All other work repeats.
      const projection =
        rows.filter(({ relation }) => relation === "le").length *
        ((dimension - rank) * (2 * dimension + 1) + 2 * dimension + 2);
      assert.equal(cold.stats.arithmetic - repeat.stats.arithmetic, projection);
      repeat.result.release();
    }
    view.release();
  }
  const settled = budget.snapshot();
  assert.equal(settled.storage.live, 0);
  budget.finish();
  assert.deepEqual(budget.snapshot().settledSpent, settled.settledSpent);
  return {
    reduction: reduced.stats,
    cold: cold?.stats,
    repeat: repeat?.stats,
    peak: budget.snapshot().storage.peakCommitted,
    width,
  };
}

function median(samples) {
  return samples.sort((a, b) => a - b)[Math.floor(samples.length / 2)];
}

// Existing exact-tick specialist, on the same zero-offset forest rows only.
// Its representation counts are not comparable to B's logical charges.
function graphForest({ dimension, rank, rows }, connected) {
  const variables = Array.from({ length: dimension }, (_, i) => ({
    id: String(i),
    size: 0,
  }));
  const relations = Array.from({ length: rank }, (_, i) => {
    const left = connected ? i : i * 2;
    return {
      id: String(i),
      from: String(left),
      to: String(left + 1),
      kind: "equal",
      gap: 0,
    };
  });
  assert.throws(
    () => solveRelations({ variables, relations, anchors: [] }),
    /At least one anchor is required/,
  );
  // Pick one component's representative; pinning does not preserve the
  // full unanchored set. Check the resulting witness on the original rows.
  const result = solveRelations({
    variables,
    relations,
    anchors: [{ id: "origin", variable: "0", position: 0 }],
  });
  assert.equal(result.status, connected ? "determined" : "underdetermined");
  const map = new Map(
    result.placements.map(({ variable, position }) => {
      assert.ok(Number.isSafeInteger(position * 64));
      return [variable, q(BigInt(position * 64))];
    }),
  );
  checkPoint(
    variables.map(({ id }) => map.get(id)),
    rows,
  );
  return {
    components: dimension - rank,
    variablesWithOrigin: dimension + 1,
    directedEdges: 2 * rank + 2,
    proposal: result.status,
    requiresAnchor: true,
    implicitComponentLabels: dimension,
  };
}

const cases = [
  dense(4, 0),
  dense(8, 2),
  dense(8, 6),
  dense(16, 8),
  dense(24, 12),
  sparse(16, true),
  sparse(16, false),
  growth(8),
  growth(8, { maxBits: 32 }, "growth-bit-cap"),
  dense(8, 2, { storage: 512 }, "storage-cap"),
  fixture(
    "residual-or",
    1,
    0,
    [row(1, () => 1n), row(1, () => 1n, 1n)],
    {},
    true,
  ),
];
const samples = Number(process.argv[2] ?? 5);
assert.ok(Number.isInteger(samples) && samples > 0);
const results = cases.map((test) => {
  const runs = Array.from({ length: samples }, () => sample(test));
  const summarize = (key) => {
    const processed = runs.flatMap((run) => (run[key] ? [run[key]] : []));
    if (processed.length === 0) return undefined;
    const { elapsedMs: _, ...counters } = processed[0];
    for (const { elapsedMs: _elapsed, ...observed } of processed)
      assert.deepEqual(observed, counters);
    return {
      ...counters,
      medianMs: median(processed.map((run) => run.elapsedMs)),
    };
  };
  return {
    name: test.name,
    dimension: test.dimension,
    nominalRank: test.rank,
    reduction: summarize("reduction"),
    cold: summarize("cold"),
    repeat: summarize("repeat"),
    peak: runs[0].peak,
    width: runs[0].width,
  };
});

console.log(
  JSON.stringify(
    {
      revision: process.argv[3],
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      parallelism: availableParallelism(),
      processMaxRssKiB: process.resourceUsage().maxRSS,
      samples,
      results,
      graph: {
        chain: graphForest(sparse(16, true), true),
        disconnected: graphForest(sparse(16, false), false),
      },
    },
    null,
    2,
  ),
);
