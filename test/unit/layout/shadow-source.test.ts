import assert from "node:assert/strict";
import { test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { resolveExistingAtWidth } from "../../../src/layout/layout.js";
import { affineFeasibility } from "../../../src/layout/math/affine-feasibility.js";
import { reduceAffine } from "../../../src/layout/math/affine-reduction.js";
import {
  deriveGrid,
  inspectGrid,
} from "../../../src/layout/math/grid-lattice.js";
import { searchGridView } from "../../../src/layout/math/grid-search.js";
import { walkBranches } from "../../../src/layout/math/logical-walk.js";
import { allowed } from "../../../src/layout/math/resource-values.js";
import {
  createScope,
  retainedBranchSlots,
} from "../../../src/layout/math/scope.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { expectProof } from "../../../src/layout/math/proof-context.js";
import { inspectClaim, verify } from "../../../src/layout/math/proof.js";
import type { Measurer } from "../../../src/layout/ports.js";
import { resolveSourceWithShadow } from "../../../src/layout/shadow/source.js";
import type {
  LayoutBox,
  LayoutEngine,
  LayoutOptions,
} from "../../../src/layout/types.js";

const q = (numerator: bigint) => ({ numerator, denominator: 1n });

function source(
  hints: unknown[] = [
    { kind: "sameRank", nodes: ["a", "b"], strength: "required" },
  ],
) {
  return SourceMapSchema.parse({
    format: 3,
    id: "shadow",
    title: "Shadow",
    layers: { main: { label: "Main" } },
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id) => [id, { label: id, layer: "main" }]),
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

function engine(proposalExtra = 0): LayoutEngine {
  return {
    layout: async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [110 * i, 0, width + proposalExtra, height] as LayoutBox,
        ]),
      ),
      edges: {},
      lanes: {},
    }),
  };
}

function measured(calls: string[] = []): Measurer {
  return {
    name: "custom measured geometry",
    measure(text, style) {
      calls.push(`${text}:${style.fontSize}`);
      return { width: 3 * style.fontSize, height: 16, left: -25 };
    },
  };
}

function budget(work = 18000, invocation = createInvocation().invocation) {
  return createBudget(
    {
      counters: {
        work,
        allocatedSlots: 5000,
        booleanNodes: 500,
        proofSteps: 200,
        admissionSteps: 40,
        arithmetic: 250,
        branchVisits: 50,
      },
      storage: 5000,
      maxDimension: 64,
      maxBits: 128,
    },
    invocation,
  );
}

test("actual measured geometry freezes before proposal, without changing legacy calls or result", async () => {
  const map = source();
  const calls: string[] = [];
  const legacy = await resolveExistingAtWidth(
    map,
    engine(),
    measured(calls),
    {},
  );
  const shadowCalls: string[] = [];
  const owner = budget();
  const shadow = await resolveSourceWithShadow(
    map,
    engine(),
    measured(shadowCalls),
    {},
    owner,
  );
  assert.deepEqual(shadow.legacy, legacy);
  assert.deepEqual(shadowCalls, calls);
  assert.equal(shadow.shadow.length, 1);
  const result = shadow.shadow[0];
  assert.equal(result?.kind, "compiled");
  const node = result.measurement.nodes[0]!;
  assert.deepEqual(node.attachment, [62, 36]); // 37.5 + 24 rounds up.
  assert.deepEqual(node.occupied, [-15, 0, 77, 36]); // x=10-25 from the shared positioned label.
  assert.equal(legacy.resolved.nodes.a.box[2], 62);
  assert.equal(result.scope.model, result.model);
  assert.equal(result.model.measurement, result.measurement.label);
  assert.equal(result.scope.model.space.frame, "source-leading-edges");
  assert.equal(result.scope.domain.kind, "grid");
  assert.equal(Object.isFrozen(node.occupied), true);
  shadow.release();
  shadow.release();
  assert.equal(owner.snapshot().storage.live, 0);
  assert.ok(owner.snapshot().settledSpent.work > 0);
});

test("shadow observation does not allow an enlarged rank proposal or leak its snapshot", async () => {
  const map = source();
  const owner = budget();
  const expected = { name: "ResultRejectedError", constraint: "sameRank" };
  await assert.rejects(
    resolveExistingAtWidth(map, engine(20), measured(), {}),
    expected,
  );
  await assert.rejects(
    resolveSourceWithShadow(map, engine(20), measured(), {}, owner),
    expected,
  );
  assert.equal(owner.snapshot().storage.live, 0);
  assert.ok(owner.snapshot().settledSpent.work > 0);
});

test("a width pass owns a different measurement/model/frame and rejects stale receipt context", async () => {
  const map = source();
  const options: LayoutOptions = { widthEm: 18 };
  const owner = budget();
  const withShadow = await resolveSourceWithShadow(
    map,
    engine(),
    measured(),
    options,
    owner,
  );
  assert.deepEqual(
    withShadow.legacy,
    await resolveExistingAtWidth(map, engine(), measured(), options),
  );
  const [natural, narrow] = withShadow.shadow;
  assert.equal(natural?.kind, "compiled");
  assert.equal(narrow?.kind, "compiled");
  assert.equal(natural.measurement.widthEm, undefined);
  assert.equal(narrow.measurement.widthEm, options.widthEm);
  assert.notEqual(natural.measurement, narrow.measurement);
  assert.notEqual(natural.scope.model.space, narrow.scope.model.space);
  assert.ok(
    narrow.measurement.nodes[0]!.attachment[0] >
      natural.measurement.nodes[0]!.attachment[0],
  );
  const point = [0n, 0n, 7040n, 0n, 14080n, 0n].map(q);
  const before = verify(
    expectProof(natural.scope, "nonempty"),
    { rule: "membership", scope: natural.scope, point },
    owner,
  );
  assert.equal(before.kind, "checked");
  assert.deepEqual(
    verify(
      expectProof(narrow.scope, "nonempty"),
      { rule: "membership", scope: natural.scope, point },
      owner,
    ),
    { kind: "rejected" },
  );
  before.claim.release();
  withShadow.release();
  assert.equal(owner.snapshot().storage.live, 0);
});

test("shadow exhaustion, throwing budget observer and source mutation leave legacy isolated", async () => {
  const map = source();
  const baseline = await resolveExistingAtWidth(map, engine(), measured(), {});
  const capped = budget(0);
  const results = await resolveSourceWithShadow(
    map,
    engine(),
    measured(),
    {},
    capped,
  );
  assert.deepEqual(results.legacy, baseline);
  assert.deepEqual(results.shadow, [
    { kind: "unresolved", reason: "exhausted", resource: "work" },
  ]);
  assert.equal(capped.snapshot().storage.live, 0);

  const throwing = budget(
    18000,
    createInvocation({
      get aborted() {
        map.nodes.a.label = "Mutated outside the owned parsed source";
        throw new Error("Diagnostic observer failed");
      },
    }).invocation,
  );
  const isolated = await resolveSourceWithShadow(
    map,
    engine(),
    measured(),
    {},
    throwing,
  );
  assert.deepEqual(isolated.legacy, baseline);
  assert.deepEqual(isolated.shadow, [
    { kind: "unresolved", reason: "execution-error" },
  ]);
  assert.equal(throwing.snapshot().storage.live, 0);
});

test("measurement failure and engine failure keep the established error path", async () => {
  const original = new Error("original measure failure");
  const map = source();
  await assert.rejects(
    resolveSourceWithShadow(
      map,
      engine(),
      {
        name: "failing",
        measure: () => {
          throw original;
        },
      },
      {},
      budget(),
    ),
    (error) => error === original,
  );

  const cause = new Error("original engine failure");
  const failing: LayoutEngine = {
    layout: async () => {
      throw cause;
    },
  };
  const owner = budget();
  await assert.rejects(
    resolveSourceWithShadow(map, failing, measured(), {}, owner),
    { name: "EngineFailedError", cause },
  );
  assert.equal(owner.snapshot().storage.live, 0);
});

test("conflicting repeat samples withhold authority without replaying the host", async () => {
  const map = source();
  map.nodes.a.label = map.nodes.b.label = "same";
  function uneven(calls: string[]): Measurer {
    let n = 0;
    return {
      name: "unstable",
      measure(text, style) {
        calls.push(`${text}:${style.fontSize}`);
        return { width: 35 + ++n, height: 16 };
      },
    };
  }
  const before: string[] = [];
  const baseline = await resolveExistingAtWidth(
    map,
    engine(),
    uneven(before),
    {},
  );
  const after: string[] = [];
  const actual = await resolveSourceWithShadow(
    map,
    engine(),
    uneven(after),
    {},
    budget(),
  );
  assert.deepEqual(actual.legacy, baseline);
  assert.deepEqual(after, before);
  assert.deepEqual(actual.shadow, [
    { kind: "unsupported", reason: "missing-measurement" },
  ]);
});

test("borrow nested original scopes through affine, lattice and verifier; retain only the receipt", async () => {
  const owner = createBudget(
    {
      counters: {
        work: 300000,
        allocatedSlots: 20000,
        booleanNodes: 10000,
        proofSteps: 5000,
        admissionSteps: 500,
        arithmetic: 20000,
        branchVisits: 500,
      },
      storage: 18000,
      maxDimension: 64,
      maxBits: 128,
    },
    createInvocation().invocation,
  );
  const resolved = await resolveSourceWithShadow(
    source(),
    engine(),
    measured(),
    {},
    owner,
  );
  const compiled = resolved.shadow[0];
  assert.equal(compiled?.kind, "compiled");
  const baseLive = owner.snapshot().storage.live;
  const atom = (occurrence: string) => ({ kind: "atom", occurrence });
  const row = (id: string, axis: number, bound: bigint) => ({
    id,
    origin: `trial:${id}`,
    row: {
      relation: "eq",
      coefficients: Array.from({ length: 6 }, (_, i) =>
        q(i === axis ? 1n : 0n),
      ),
      bound: q(bound),
    },
  });
  // Branch assumptions are diagnostic trials. The measured source ledger is
  // still the same-rank fact on a,b. No engine proposal supplies these rows.
  const alternatives = createScope(compiled.model, compiled.scope.domain, {
    occurrences: [
      row("a0", 0, 0n),
      row("a2", 0, 2n),
      row("b3", 2, 3n),
      row("b5", 2, 5n),
    ],
    formula: {
      kind: "and",
      children: [
        { kind: "or", children: [atom("a0"), atom("a2")] },
        { kind: "or", children: [atom("b3"), atom("b5")] },
      ],
    },
  });
  const walk = walkBranches(alternatives, owner);
  const leaf = walk.next();
  assert.equal(leaf.done, false);
  const { scope } = leaf.value;
  assert.equal(scope.model, compiled.model);
  assert.equal(scope.domain, compiled.scope.domain);
  assert.equal(retainedBranchSlots(scope), 8);
  assert.ok(owner.snapshot().storage.live >= baseLive + 8);
  const affine = reduceAffine(scope, owner);
  assert.equal(affine.kind, "view");
  assert.equal(affine.view.scope, scope);
  assert.equal(affine.view.complete, false);
  assert.equal(affineFeasibility(affine.view).kind, "unsupported");
  const grid = deriveGrid(scope, owner);
  assert.equal(grid.kind, "checked");
  assert.equal(grid.view.scope, scope);
  const layer = inspectGrid(grid.view);
  assert.equal(layer?.kind, "lattice");
  const hit = searchGridView(
    grid.view,
    scope,
    [layer.basis.map(() => 0n)],
    owner,
  );
  assert.equal(hit.kind, "checked");
  assert.equal(hit.claim.expected.scope, scope);
  const evidence = inspectClaim(hit.claim);
  assert.equal(evidence?.kind, "member");
  assert.deepEqual(evidence.point.slice(0, 4), [q(0n), q(0n), q(3n), q(0n)]);

  // The solver views borrow branch ancestry, so both end before the walk.
  // The checked receipt has bought its own ancestry.
  grid.view.release();
  affine.view.release();
  assert.equal(inspectGrid(grid.view), undefined);
  assert.equal(affineFeasibility(affine.view).kind, "closed");
  const spent = owner.snapshot().settledSpent;
  walk.return(allowed(undefined));
  assert.equal(inspectClaim(hit.claim), evidence);
  assert.ok(owner.snapshot().storage.live >= baseLive + 8);
  assert.deepEqual(owner.snapshot().settledSpent, spent);
  hit.claim.release();
  resolved.release();
  assert.equal(owner.snapshot().storage.live, 0);
});

test("shadow observes no extra getters on measurements or the provider", async () => {
  const map = source();
  function getters(
    reads: string[],
    kind: "width" | "name" | "measure",
  ): Measurer {
    if (kind === "width")
      return {
        name: "width accessor",
        measure() {
          let read = 0;
          return {
            get width() {
              reads.push("width");
              return 48 + 16 * read++;
            },
            height: 16,
          };
        },
      };
    if (kind === "name")
      return {
        get name() {
          reads.push("name");
          return `observer ${reads.length}`;
        },
        measure: () => ({ width: 48, height: 16 }),
      };
    return {
      name: "method accessor",
      get measure() {
        reads.push("measure");
        const width = 40 + 8 * reads.length;
        return () => ({ width, height: 16 });
      },
    };
  }
  for (const kind of ["width", "name", "measure"] as const) {
    const before: string[] = [];
    const baseline = await resolveExistingAtWidth(
      map,
      engine(),
      getters(before, kind),
      {},
    );
    const after: string[] = [];
    const owner = budget();
    const actual = await resolveSourceWithShadow(
      map,
      engine(),
      getters(after, kind),
      {},
      owner,
    );
    assert.deepEqual(actual.legacy, baseline, kind);
    assert.deepEqual(after, before, kind);
    if (kind === "measure") {
      assert.equal(actual.shadow[0]?.kind, "compiled");
    } else {
      assert.deepEqual(actual.shadow, [
        { kind: "unsupported", reason: "missing-measurement" },
      ]);
    }
    actual.release();
    assert.equal(owner.snapshot().storage.live, 0);
  }
});
