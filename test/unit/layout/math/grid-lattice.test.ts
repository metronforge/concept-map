import assert from "node:assert/strict";
import { test } from "vitest";
import { createBudget } from "../../../../src/layout/math/budget.js";
import { gridArithmetic } from "../../../../src/layout/math/grid-arithmetic.js";
import { checkGridTransform } from "../../../../src/layout/math/grid-hermite.js";
import {
  deriveGrid,
  inspectGrid,
  type GridView,
} from "../../../../src/layout/math/grid-lattice.js";
import { checkGridObstruction } from "../../../../src/layout/math/grid-obstruction.js";
import { searchGridView } from "../../../../src/layout/math/grid-search.js";
import { createInvocation } from "../../../../src/layout/math/invocation.js";
import { createModel } from "../../../../src/layout/math/ledger.js";
import { expectProof } from "../../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../../src/layout/math/proof.js";
import { rebuildRevision } from "../../../../src/layout/math/revision-ledger.js";
import {
  createScope,
  originalDomain,
} from "../../../../src/layout/math/scope.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";
import {
  gridMembers,
  integer,
  type Point,
} from "../../oracles/exact-membership.js";

const n = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });
const options = {
  counters: {
    work: 30_000,
    arithmetic: 3_000,
    allocatedSlots: 5_000,
    booleanNodes: 500,
    proofSteps: 300,
    branchVisits: 30,
    admissionSteps: 30,
  },
  storage: 2000,
  maxBits: 128,
  maxDimension: 16,
};
const fresh = () => createBudget(options, createInvocation().invocation);
const space = coordinateSpace({
  id: "independent",
  frame: "original",
  coordinates: [
    { id: "x", unit: "px" },
    { id: "y", unit: "px" },
  ],
});
const half = originalDomain(space, { kind: "grid", step: n(1n, 2n) });
const row = (id: string, c: bigint[], b: bigint, relation = "eq") => ({
  id,
  origin: id,
  row: { coefficients: c.map((x) => n(x)), bound: n(b), relation },
});
const atom = (occurrence: string) => ({ kind: "atom", occurrence });
const model = (
  occurrences: ReturnType<typeof row>[],
  geometry = "measurement",
) =>
  createModel({
    space,
    measurement: geometry,
    revisionLabel: "same-label",
    occurrences,
    groups: occurrences.map(({ id }) => ({ id, formula: atom(id) })),
  });
function checked(result: ReturnType<typeof deriveGrid>): GridView {
  if (result.kind !== "checked") throw new Error(result.kind);
  return result.view;
}

test("sampled original half-grid agrees exactly with complete redundant rank-one lattice", () => {
  const first = row("a", [2n, 4n], 1n);
  const duplicate = row("b", [-4n, -8n], -2n);
  const scope = createScope(model([first, duplicate]), half);
  const budget = fresh();
  const view = checked(deriveGrid(scope, budget));
  const layer = inspectGrid(view);
  if (layer?.kind !== "lattice") throw new Error("Expected a complete basis");
  assert.equal(layer.basis.length, 1);
  const oracle = [
    ...gridMembers(
      {
        and: [
          {
            relation: "eq",
            coefficients: [integer(2n), integer(4n)],
            right: integer(1n),
          },
          {
            relation: "eq",
            coefficients: [integer(-4n), integer(-8n)],
            right: integer(-2n),
          },
        ],
      },
      {
        step: [1n, 2n],
        axes: Array.from({ length: 2 }, () => ({
          origin: integer(0n),
          first: -3n,
          last: 3n,
        })),
      },
    ),
  ];
  const key = (point: Point) =>
    point.map(([a, b]) => String((a * 2n) / b)).join(",");
  const actual = new Set<string>();
  for (let z = -12n; z <= 12n; z++) {
    const ticks = layer.point.map((p, i) => {
      const v = layer.basis[0]![i]!;
      assert.equal((2n * p.numerator) % p.denominator, 0n);
      assert.equal((2n * v.numerator) % v.denominator, 0n);
      return (
        (2n * p.numerator) / p.denominator +
        ((2n * v.numerator) / v.denominator) * z
      );
    });
    if (ticks.every((v) => v >= -3n && v <= 3n)) actual.add(ticks.join(","));
  }
  assert.deepEqual([...actual].sort(), oracle.map(key).sort());
  const prior = budget.snapshot().settledSpent.allocatedSlots;
  view.release();
  assert.equal(inspectGrid(view), undefined);
  assert.equal(budget.snapshot().storage.live, 0);
  assert.equal(budget.snapshot().settledSpent.allocatedSlots, prior);
});

test("kernel membership alone accepts a nonprimitive basis but two-way replay rejects it", () => {
  assert.equal(
    checkGridTransform(
      [{ cells: [1n, 0n], bound: 0n, scale: 1n }],
      2,
      {
        rows: [[1n, 0n]],
        pivots: [0],
        transform: [
          [1n, 0n],
          [0n, 2n],
        ],
        inverse: [
          [1n, 0n],
          [0n, 0n],
        ],
      },
      gridArithmetic(fresh()),
    ),
    false,
  );
});

test("combined grid obstruction binds exact rows and preserves rational feasibility", () => {
  const source = model([row("a", [2n, 2n], 1n), row("b", [2n, -2n], 0n)]);
  const scope = createScope(source, half);
  const budget = fresh();
  const view = checked(deriveGrid(scope, budget));
  const layer = inspectGrid(view);
  assert.equal(layer?.kind, "excluded");
  if (layer?.kind !== "excluded") return;
  assert.equal(checkGridObstruction(scope, layer.terms, budget), true);
  const foreign = createScope(
    model([row("a", [2n, 2n], 1n), row("b", [2n, -2n], 0n)]),
    half,
  );
  assert.equal(checkGridObstruction(foreign, layer.terms, budget), false);
  assert.equal(
    checkGridObstruction(
      scope,
      layer.terms.map((term) => ({ ...term, weight: n(0n) })),
      budget,
    ),
    false,
  );
  const rational = createScope(
    source,
    originalDomain(space, { kind: "rational" }),
  );
  const member = verify(
    expectProof(rational, "nonempty"),
    { scope: rational, rule: "membership", point: [n(1n, 4n), n(1n, 4n)] },
    budget,
  );
  assert.equal(member.kind, "checked");
  if (member.kind === "checked") member.claim.release();
  view.release();
});

test("inequality-only T revision reuses the equality layer and checks the new full scope", () => {
  const source = model([row("fixed", [2n, 0n], 1n)]);
  const scope = createScope(source, half);
  const budget = fresh();
  const view = checked(deriveGrid(scope, budget));
  const change = rebuildRevision(
    source,
    "inequality-edit",
    [],
    model([row("ceiling", [0n, 1n], -1n, "le")]),
    budget,
  );
  if (change.kind !== "allowed") throw new Error(change.kind);
  const target = createScope(change.value, half);
  assert.equal(
    searchGridView(view, target, [[0n]], budget).kind,
    "search-miss",
  );
  const result = searchGridView(view, target, [[-2n], [2n]], budget);
  assert.equal(result.kind, "checked");
  if (result.kind === "checked") {
    assert.equal(result.claim.expected.scope, target);
    const evidence = inspectClaim(result.claim);
    assert.equal(evidence?.kind, "member");
    if (evidence?.kind === "member") {
      assert.equal(evidence.point[0]?.numerator, 1n);
      assert.equal(evidence.point[0]?.denominator, 2n);
      assert.equal(evidence.point[1]?.numerator, -1n);
    }
    result.claim.release();
  }
  const stale = createScope(model([row("fixed", [2n, 0n], 2n)]), half);
  assert.equal(searchGridView(view, stale, [[0n]], budget).kind, "stale");
  const changedDomain = createScope(
    source,
    originalDomain(space, { kind: "grid", step: n(1n) }),
  );
  assert.equal(
    searchGridView(view, changedDomain, [[0n]], budget).kind,
    "stale",
  );
  const withdrawn = rebuildRevision(
    source,
    "withdraw",
    ["fixed"],
    undefined,
    budget,
  );
  if (withdrawn.kind !== "allowed") throw new Error(withdrawn.kind);
  assert.equal(
    searchGridView(view, createScope(withdrawn.value, half), [[0n]], budget)
      .kind,
    "stale",
  );
  assert.equal(searchGridView(view, scope, [[0n]], fresh()).kind, "stale");
  view.release();
});

test("an alternative is residual, so its local equality may not exclude a global point", () => {
  const disjunctive = createModel({
    space,
    measurement: "measurement",
    revisionLabel: "r",
    occurrences: [row("off-grid", [4n, 0n], 1n), row("origin", [1n, 0n], 0n)],
    groups: [
      {
        id: "or",
        formula: { kind: "or", children: [atom("off-grid"), atom("origin")] },
      },
    ],
  });
  const scope = createScope(disjunctive, half);
  const budget = fresh();
  const view = checked(deriveGrid(scope, budget));
  const result = searchGridView(view, scope, [[0n, 0n]], budget);
  assert.equal(result.kind, "checked");
  if (result.kind === "checked") result.claim.release();
  assert.equal(
    checkGridObstruction(
      scope,
      [{ occurrence: disjunctive.ledger.occurrences[0]!, weight: n(1n, 2n) }],
      budget,
    ),
    false,
  );
  view.release();
});

test("zero-width constant systems and resource exhaustion are distinct from search miss", () => {
  const noAxes = coordinateSpace({
    id: "unit",
    frame: "origin",
    coordinates: [],
  });
  const grid = originalDomain(noAxes, { kind: "grid", step: n(3n) });
  const scoped = (bound: bigint) =>
    createScope(
      createModel({
        space: noAxes,
        revisionLabel: "r",
        measurement: "m",
        occurrences: [row("constant", [], bound)],
        groups: [{ id: "constant", formula: atom("constant") }],
      }),
      grid,
    );
  const budget = fresh();
  const emptyPoint = checked(deriveGrid(scoped(0n), budget));
  assert.deepEqual(inspectGrid(emptyPoint), {
    kind: "lattice",
    point: [],
    basis: [],
  });
  emptyPoint.release();
  const obstruction = checked(deriveGrid(scoped(1n), budget));
  assert.equal(inspectGrid(obstruction)?.kind, "excluded");
  obstruction.release();
  const capped = createBudget(
    { ...options, counters: { ...options.counters, arithmetic: 0 } },
    createInvocation().invocation,
  );
  assert.deepEqual(
    deriveGrid(createScope(model([row("x", [1n, 0n], 0n)]), half), capped),
    { kind: "exhausted", resource: "arithmetic" },
  );
  assert.equal(capped.snapshot().storage.live, 0);
  assert.ok(capped.snapshot().settledSpent.allocatedSlots > 0);
});

test("fractional affine coefficients lift to the original grid and check residual bounds", () => {
  // (2x+y)/6 = 1/6 becomes 2 u + v = 2 at half-tick step.
  const equality = {
    id: "fraction",
    origin: "fraction",
    row: {
      relation: "eq",
      coefficients: [n(1n, 3n), n(1n, 6n)],
      bound: n(1n, 6n),
    },
  };
  const source = model([equality, row("x-min", [-1n, 0n], 0n, "le")]);
  const scope = createScope(source, half);
  const budget = fresh();
  const view = checked(deriveGrid(scope, budget));
  const choices = Array.from({ length: 7 }, (_, i) => [BigInt(i - 3)]);
  const result = searchGridView(view, scope, choices, budget);
  if (result.kind !== "checked") throw new Error(result.kind);
  const claim = inspectClaim(result.claim);
  if (claim?.kind !== "member") throw new Error("Expected membership");
  const points = [
    ...gridMembers(
      {
        and: [
          {
            relation: "eq",
            coefficients: [
              [1n, 3n],
              [1n, 6n],
            ],
            right: [1n, 6n],
          },
          {
            relation: "le",
            coefficients: [integer(-1n), integer(0n)],
            right: integer(0n),
          },
        ],
      },
      {
        step: [1n, 2n],
        axes: Array.from({ length: 2 }, () => ({
          origin: integer(0n),
          first: -10n,
          last: 10n,
        })),
      },
    ),
  ];
  assert.ok(
    points.some((point) =>
      point.every(
        ([p, q], i) =>
          p * claim.point[i]!.denominator === q * claim.point[i]!.numerator,
      ),
    ),
  );
  result.claim.release();
  view.release();
});

test("disposal during a callback keeps active storage charged and cannot publish a grid witness", () => {
  let active = false;
  let view: GridView;
  const control = createInvocation({
    get aborted() {
      if (active) {
        active = false;
        const before = budget.snapshot().storage.live;
        assert.ok(before > 0);
        view.release();
        assert.equal(budget.snapshot().storage.live, before);
      }
      return false;
    },
  });
  const budget = createBudget(options, control.invocation);
  const scope = createScope(model([row("fixed", [2n, 0n], 1n)]), half);
  view = checked(deriveGrid(scope, budget));
  active = true;
  assert.deepEqual(searchGridView(view, scope, [[0n]], budget), {
    kind: "closed",
  });
  assert.equal(budget.snapshot().settledSpent.branchVisits, 1);
  assert.equal(budget.snapshot().storage.live, 0);
  view.release();
});
