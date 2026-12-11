import { routeStatedFallback } from "../../../src/layout/stated-fallback.js";
import { expect, test } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre";
import { elkEngine } from "../../../src/layout/elk";
import { SourceMapSchema } from "../../../src/schema";
import {
  layout,
  check,
  isStatedRelationsError,
} from "../../../src/layout/index";
import type {
  LayoutBox,
  LayoutEngine,
  UnsupportedHint,
} from "../../../src/layout/types";
import { buildProblem } from "../../../src/layout/build-problem";
import { fontTableMeasurer } from "../../../src/layout/measure";
import { placeRelations } from "../../../src/layout/place-relations";

const source = (hints: unknown[]) =>
  SourceMapSchema.parse({
    format: 3,
    id: "grid",
    title: "Grid",
    layers: { l: { label: "Layer" } },
    nodes: { a: { label: "A", layer: "l" }, b: { label: "B", layer: "l" } },
    edges: {},
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: { hints },
  });
const engine = (nodes: Record<string, LayoutBox>): LayoutEngine => ({
  async layout() {
    return { nodes: structuredClone(nodes), edges: {}, lanes: {} };
  },
});

function measuredCandidate(
  map: ReturnType<typeof source>,
  nodes: Record<string, LayoutBox>,
) {
  const problem = buildProblem(map, fontTableMeasurer.measure);
  return placeRelations(
    map,
    {
      ...problem,
      nodes: problem.nodes.map((node) => ({
        ...node,
        width: nodes[node.id]![2],
        height: nodes[node.id]![3],
      })),
    },
    {
      kind: "placed",
      result: { nodes, edges: {}, lanes: {} },
      unsupported: [],
    },
    fontTableMeasurer,
    routeStatedFallback,
  );
}

for (const strength of ["required", "preferred"] as const)
  test(`${strength}: fractional engine anchors emit the checked alignment`, async () => {
    const map = source([
      {
        kind: "align",
        nodes: ["a", "b"],
        same: "x",
        anchor: "start",
        strength,
      },
    ]);
    const nodes: Record<string, LayoutBox> = {
      a: [(100 - 0.49) / 64, -0.5 / 64, 128.001, 64.001],
      b: [(100 + 0.49) / 64, 100.5 / 64 + 100, 128.001, 64.001],
    };
    const dropped: UnsupportedHint[] = [];
    const candidate = measuredCandidate(map, nodes);
    expect(candidate.result.nodes).toEqual({
      a: [100 / 64, -0, 128 + 1 / 64, 64 + 1 / 64],
      b: [100 / 64, 6501 / 64, 128 + 1 / 64, 64 + 1 / 64],
    });
    const resolved = await layout(map, engine(nodes), {
      onUnsupportedHints: (h) => dropped.push(...h),
    });
    expect(dropped).toEqual([]);
    expect(
      check(map, resolved).constraints.find((c) => c.kind === "align")?.holds,
    ).toBe(true);
    expect(resolved.nodes.a.box[0]).toBe(resolved.nodes.b.box[0]);
    expect(resolved.nodes.a.box.slice(2)).toEqual([60, 36]);
    expect(nodes.a).toEqual([(100 - 0.49) / 64, -0.5 / 64, 128.001, 64.001]);
  });

for (const anchor of ["centre", "end"] as const)
  test(`${anchor}: unequal measured extents agree with the returned anchors`, async () => {
    const map = source([
      {
        kind: "align",
        nodes: ["a", "b"],
        same: "x",
        anchor,
        strength: "required",
      },
    ]);
    const resolved = await layout(
      map,
      engine({
        a: [-0.5 / 64, 0, 128, 64],
        b: [100.5 / 64, 200, 130, 64],
      }),
      {
        measureLabel: (text) => ({
          width: text === "B" ? 106 : 104,
          height: 44,
        }),
      },
    );
    expect(
      check(map, resolved).constraints.find((c) => c.kind === "align")?.holds,
    ).toBe(true);
    expect(resolved.nodes.a.box.slice(2)).toEqual([128, 64]);
    expect(resolved.nodes.b.box.slice(2)).toEqual([130, 64]);
    expect(resolved.nodes.a.box[0] - resolved.nodes.b.box[0]).toBe(
      anchor === "centre" ? 1 : 2,
    );
  });

test("exact gaps ignore an enlarged engine attachment", async () => {
  const map = source([
    {
      kind: "relation",
      node: "b",
      side: "right",
      of: "a",
      gap: 32,
      exact: true,
      strength: "required",
    },
  ]);
  const resolved = await layout(
    map,
    engine({ a: [-1.5 / 64, 0, 128.001, 64], b: [160, 200, 128, 64] }),
  );
  const [a, b] = [resolved.nodes.a.box, resolved.nodes.b.box];
  expect(a[2]).toBe(60);
  expect(b[0] - a[0] - a[2]).toBe(32);
  expect(
    check(map, resolved).constraints.find((c) => c.kind === "relation")?.holds,
  ).toBe(true);
});

test("a required centre pin is preserved after size normalization", () => {
  const map = source([
    {
      kind: "pin",
      node: "a",
      at: [100 + 1 / 128, 100 + 1 / 128],
      strength: "required",
    },
    {
      kind: "align",
      nodes: ["a", "b"],
      same: "x",
      anchor: "start",
      strength: "required",
    },
  ]);
  const candidate = measuredCandidate(map, {
    a: [0, 0, 128.001, 64.001],
    b: [0, 200, 128.001, 64.001],
  });
  const [x, y, w, h] = candidate.result.nodes.a;
  expect([x + w / 2, y + h / 2]).toEqual([100 + 1 / 128, 100 + 1 / 128]);
});

test("an odd half-tick required pin proves a grid-only exclusion", async () => {
  const map = source([
    { kind: "pin", node: "a", at: [100 + 1 / 128, 100], strength: "required" },
    {
      kind: "align",
      nodes: ["a", "b"],
      same: "x",
      anchor: "start",
      strength: "required",
    },
  ]);
  const error = await layout(
    map,
    engine({ a: [0, 0, 60, 36], b: [0, 200, 60, 36] }),
  ).catch((e: unknown) => e);
  expect(isStatedRelationsError(error)).toBe(true);
  if (isStatedRelationsError(error)) {
    expect(error.data.status).toBe("grid");
    expect(error.data.paths).toContain("layout.hints[0]");
    expect(error.data.certificate).toBeUndefined();
  }
});

for (const [name, base] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const widthEm of [undefined, 8])
    test(`${name}/${widthEm ?? "natural"}: normalized boxes hold preferred alignment`, async () => {
      const map = source([
        { kind: "align", nodes: ["a", "b"], same: "x", anchor: "start" },
      ]);
      const fractional: LayoutEngine = {
        async layout(graph) {
          const result = await base.layout(graph);
          for (const box of Object.values(result.nodes)) {
            box[0] -= 0.49 / 64;
            box[1] += 0.5 / 64;
          }
          return result;
        },
      };
      const dropped: UnsupportedHint[] = [];
      const resolved = await layout(map, fractional, {
        widthEm,
        onUnsupportedHints: (h) => dropped.push(...h),
      });
      expect(dropped).toEqual([]);
      expect(
        check(map, resolved).constraints.find((c) => c.kind === "align")?.holds,
      ).toBe(true);
      for (const { box } of Object.values(resolved.nodes))
        expect(box.every((v) => Number.isSafeInteger(v * 64))).toBe(true);
    });

test("authored fractional geometry bypasses normalization", async () => {
  const map = source([
    { kind: "align", nodes: ["a", "b"], same: "x", anchor: "start" },
  ]);
  const resolved = await layout(
    map,
    engine({ a: [0, 0, 128, 64], b: [0, 200, 128, 64] }),
  );
  resolved.nodes.a.box = [16.001, 16.002, 128.003, 64.004];
  resolved.nodes.b.box = [16.005, 216.006, 128.007, 64.008];
  const before = structuredClone(resolved);
  expect(await layout(resolved, engine({}), { widthEm: 8 })).toEqual(before);
});

test("size normalization survives when every position already satisfies the relation", () => {
  const map = source([
    {
      kind: "align",
      nodes: ["a", "b"],
      same: "x",
      anchor: "start",
      strength: "required",
    },
  ]);
  const candidate = measuredCandidate(map, {
    a: [0, 0, 128.001, 64.001],
    b: [0, 200, 128.001, 64.001],
  });
  expect(candidate.result.nodes.a.slice(2)).toEqual([
    128 + 1 / 64,
    64 + 1 / 64,
  ]);
  expect(candidate.result.nodes.b.slice(2)).toEqual([
    128 + 1 / 64,
    64 + 1 / 64,
  ]);
});
