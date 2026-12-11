import { routeStatedFallback } from "../../../src/layout/stated-fallback.js";
import { expect, test, vi } from "vitest";
import { layout } from "../../../src/layout/index.js";
import * as proof from "../../../src/layout/math/proof.js";
import * as policy from "../../../src/layout/policy/relation-preferences.js";
import type { Budget } from "../../../src/layout/math/budget.js";
import type { Scope } from "../../../src/layout/math/scope.js";
import * as statedSolve from "../../../src/layout/relations/stated-solve.js";
import { SourceMapSchema } from "../../../src/schema.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { placeRelations } from "../../../src/layout/place-relations.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import type { LayoutResult } from "../../../src/layout/types.js";

function fixture(unsafeLast: boolean) {
  const safe = {
    kind: "relation",
    node: "c",
    of: "d",
    side: "right",
    gap: 120,
    exact: true,
    strength: "preferred",
  };
  const unsafe = {
    kind: "align",
    nodes: ["a", "b"],
    same: "x",
    anchor: "start",
    strength: "preferred",
  };
  const source = SourceMapSchema.parse({
    format: 3,
    id: "fallback",
    title: "Fallback",
    layers: { l: { label: "Layer" } },
    nodes: Object.fromEntries(
      ["a", "b", "c", "d"].map((id) => [id, { label: id, layer: "l" }]),
    ),
    edges: { loop: { from: "a", to: "a" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: {
      hints: [
        {
          kind: "side",
          edge: "loop",
          end: "from",
          side: "top",
          strength: "required",
        },
        {
          kind: "side",
          edge: "loop",
          end: "to",
          side: "top",
          strength: "required",
        },
        ...(unsafeLast ? [safe, unsafe] : [unsafe, safe]),
        { ...safe, gap: 121 },
      ],
    },
  });
  const original: LayoutResult = {
    nodes: {
      a: [0, 0, 60, 36],
      b: [200, -40, 60, 36],
      c: [200, 200, 60, 36],
      d: [400, 400, 60, 36],
    },
    edges: {
      loop: {
        points: [
          [30, 0],
          [30, -40],
          [0, -40],
          [0, -20],
          [30, -20],
          [30, 0],
        ],
      },
    },
    lanes: {},
  };
  return { source, original };
}

for (const unsafeLast of [true, false])
  test(`routing drops preferences in reverse order, unsafe last: ${unsafeLast}`, () => {
    const { source, original } = fixture(unsafeLast);
    const saved = structuredClone(original);
    const solves = vi.spyOn(statedSolve, "placeStated");
    const placed = placeRelations(
      source,
      buildProblem(source, fontTableMeasurer.measure),
      { kind: "placed", result: original, unsupported: [] },
      fontTableMeasurer,
      routeStatedFallback,
    );
    expect(placed.result.nodes.c[0]).toBe(unsafeLast ? 580 : 200);
    expect(placed.result.nodes.b).toEqual(original.nodes.b);
    expect(placed.dropped?.[0]).toMatchObject({
      path: "layout.hints[4]",
      // ADR 0034: the source rows of the required hints and the two
      // preferences alone contradict each other in the placement state.
      reason: "contradiction",
      conflicts: [
        unsafeLast ? "layout.hints[2]" : "layout.hints[3]",
        "layout.hints[4]",
      ],
    });
    expect(placed.dropped?.slice(1).map((h) => h.path)).toEqual(
      unsafeLast ? ["layout.hints[3]"] : ["layout.hints[3]", "layout.hints[2]"],
    );
    for (const hint of placed.dropped?.slice(1) ?? []) {
      expect(hint.reason).toBe("unsupported");
      expect(hint.message).toContain("arrows could not be routed");
    }
    expect(original).toEqual(saved);
    // The first rollback restores its prior drawing. A second rollback
    // reconstructs the surviving prefix once after the checkpoint was used.
    expect(solves).toHaveBeenCalledTimes(unsafeLast ? 4 : 5);
    solves.mockRestore();
  });

test("unroutable required geometry remains a routing failure after preferences are dropped", () => {
  const { source, original } = fixture(true);
  source.layout!.hints[3].strength = "required";
  expect(() =>
    placeRelations(
      source,
      buildProblem(source, fontTableMeasurer.measure),
      { kind: "placed", result: original, unsupported: [] },
      fontTableMeasurer,
      routeStatedFallback,
    ),
  ).toThrow(
    expect.objectContaining({
      kind: "stated-relations",
      data: expect.objectContaining({
        status: "routing",
        paths: ["layout.hints[3]"],
      }),
    }),
  );
});

test("a new measured revision cannot restore an earlier route checkpoint", () => {
  const { source, original } = fixture(true);
  const run = (result: LayoutResult, width: number) => {
    const measure = (
      text: Parameters<typeof fontTableMeasurer.measure>[0],
      style: Parameters<typeof fontTableMeasurer.measure>[1],
    ) =>
      text === "d"
        ? { width: width - 24, height: 12 }
        : fontTableMeasurer.measure(text, style);
    return placeRelations(
      source,
      buildProblem(source, measure),
      { kind: "placed", result, unsupported: [] },
      { name: "width control", measure },
      routeStatedFallback,
    );
  };
  const natural = run(original, 60);
  const revised = structuredClone(original);
  revised.nodes.d[2] = 80;
  const changed = run(revised, 80);
  expect(natural.result.nodes.c[0]).toBe(400 + 60 + 120);
  expect(changed.result.nodes.c[0]).toBe(400 + 80 + 120);
  expect(changed.dropped).toEqual(natural.dropped);
  expect(changed.result.nodes.b).toEqual(revised.nodes.b);
});

test("public route refusal restores the preceding checked selection on the measured model", async () => {
  const { source, original } = fixture(true);
  source.layout!.hints.pop();
  const engine = {
    name: "loop fixture",
    capabilities: { direction: "preferred", side: "required" } as const,
    async place() {
      return original;
    },
    async layout() {
      return original;
    },
  };
  const publication: {
    selected?: Scope;
    spent?: ReturnType<Budget["snapshot"]>["settledSpent"];
  } = {};
  const realSelect = policy.selectRelationPreferences;
  const transaction = vi
    .spyOn(policy, "selectRelationPreferences")
    .mockImplementation((...args) => {
      const result = realSelect(...args);
      publication.selected = args[0].current();
      publication.spent = args[4].snapshot().settledSpent;
      return result;
    });
  const verify = vi.spyOn(proof, "verify");
  const dropped = vi.fn();
  try {
    const resolved = await layout(source, engine, {
      intent: false,
      onUnsupportedHints: dropped,
    });
    expect(transaction).toHaveBeenCalledTimes(1);
    const [, mandatory, , ,] = transaction.mock.calls[0]!;
    const selected = publication.selected!;
    expect(selected.model).toBe(mandatory.model);
    expect(selected.domain).toBe(mandatory.domain);
    expect(selected.selection).toMatchObject({
      kind: "and",
      children: [
        { occurrence: { origin: expect.stringMatching(/^layout.hints\[2\]/) } },
      ],
    });
    expect(
      verify.mock.calls
        .filter(([expected]) => expected.proposition === "nonempty")
        .some(([expected]) => expected.scope === selected),
    ).toBe(true);
    expect(publication.spent?.work).toBeGreaterThan(0);
    expect(
      resolved.nodes.c.box[0] -
        resolved.nodes.d.box[0] -
        resolved.nodes.d.box[2],
    ).toBe(120);
    expect(resolved.nodes.b.box[0] - resolved.nodes.a.box[0]).toBe(200);
    expect(dropped.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        path: "layout.hints[3]",
        reason: "unsupported",
      }),
    ]);
  } finally {
    transaction.mockRestore();
    verify.mockRestore();
  }
});
