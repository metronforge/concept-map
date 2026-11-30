import { expect, test } from "vitest";
import type { LayoutProblem } from "../../../src/layout/problem";
import type { LayoutResult } from "../../../src/layout/types";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective";
import { normalizeRelations } from "../../../src/layout/relations/normalize";

import { buildProblem } from "../../../src/layout/build-problem";
import { elkEngine } from "../../../src/layout/elk";
import { fontTableMeasurer } from "../../../src/layout/measure";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";

function fixture(direction: "down" | "right") {
  const problem: LayoutProblem = {
    nodes: ["a", "b"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [],
    groups: [],
    constraints: [
      { kind: "direction", strength: "preferred", direction },
      { kind: "pin", strength: "preferred", node: "a", position: [10, 10] },
      { kind: "pin", strength: "preferred", node: "b", position: [110, 110] },
    ],
  };
  const original: LayoutResult = {
    nodes: { a: [200, 200, 20, 20], b: [100, 100, 20, 20] },
    edges: {},
    lanes: {},
  };
  return { problem, original };
}

test.each(["down", "right"] as const)(
  "%s returns one certified placement on both axes without mutating the engine drawing",
  (direction) => {
    const { problem, original } = fixture(direction);
    const before = structuredClone({ problem, original });
    const result = jointSketchPlacement(problem, original)!;
    expect(result.nodes).toEqual({ a: [0, 0, 20, 20], b: [100, 100, 20, 20] });
    const graph = normalizeRelations(result.system);
    const positions = [
      0,
      ...graph.variables.map((id, i) => {
        const box = result.nodes[id.slice(2)];
        return box
          ? box[id.startsWith("x.") ? 0 : 1] * 64
          : result.positions[i + 1];
      }),
    ];
    expect(
      checkObjectiveCertificate(
        graph,
        result.terms,
        positions,
        result.certificate,
      ),
    ).toBe(true);
    positions[graph.variables.indexOf("x.a") + 1]++;
    expect(
      checkObjectiveCertificate(
        graph,
        result.terms,
        positions,
        result.certificate,
      ),
    ).toBe(false);
    expect(result.counts).toMatchObject({ fixedBoxes: 0, freeBoxes: 2 });
    expect({ problem, original }).toEqual(before);
  },
);

test("preserves required pins and counts boxes fixed on both axes", () => {
  const { problem, original } = fixture("down");
  problem.constraints.push({
    kind: "pin",
    strength: "required",
    node: "a",
    position: [40, 50],
  });
  const result = jointSketchPlacement(problem, original)!;
  expect(result.nodes.a).toEqual([30, 40, 20, 20]);
  expect(result.counts).toMatchObject({ fixedBoxes: 1, freeBoxes: 1 });
});

test("refuses contradictory required pins", () => {
  const { problem, original } = fixture("down");
  problem.constraints.push(
    { kind: "pin", strength: "required", node: "a", position: [40, 50] },
    { kind: "pin", strength: "required", node: "a", position: [60, 50] },
  );
  expect(jointSketchPlacement(problem, original)).toBeNull();
});

test("reports dropped sketch pairs while preserving the forward arrow gap", () => {
  const { problem, original } = fixture("down");
  original.nodes = { a: [0, 200, 20, 20], b: [0, 0, 20, 20] };
  problem.edges.push({ id: "ba", from: "b", to: "a" });
  const dropped: string[] = [];
  const result = jointSketchPlacement(problem, original, (relation) =>
    dropped.push(relation.id),
  )!;
  expect(dropped).toContain("sketch.a:b");
  expect(result.nodes.a[1] - result.nodes.b[1]).toBeGreaterThanOrEqual(84);
});

test.each([
  ["down", 0, 20],
  ["right", 0, 20],
  ["down", 8, 28],
  ["right", 8, 28],
  ["down", 50, 70],
  ["right", 50, 70],
  ["down", 100, 84],
  ["right", 100, 84],
] as const)(
  "%s preserves clearance from a %s-unit engine gap after dropping rank order",
  (direction, engineGap, minimumDistance) => {
    const rank = direction === "right" ? 0 : 1;
    const point = (cross: number, along: number): [number, number] =>
      rank === 0 ? [along, cross] : [cross, along];
    const problem: LayoutProblem = {
      nodes: [
        { id: "a", width: 20, height: 20 },
        { id: "b", width: 20, height: 20, lane: "work" },
        { id: "c", width: 20, height: 20 },
      ],
      edges: [{ id: "ca", from: "c", to: "a" }],
      groups: [{ id: "work", label: { width: 0, height: 0 } }],
      constraints: [
        { kind: "direction", strength: "preferred", direction },
        {
          kind: "pin",
          strength: "preferred",
          node: "a",
          position: point(10, 10),
        },
        {
          kind: "pin",
          strength: "preferred",
          node: "b",
          position: point(10, 94),
        },
      ],
    };
    const original: LayoutResult = {
      nodes: {
        a: [...point(0, 50 + engineGap), 20, 20],
        b: [...point(0, 30), 20, 20],
        c: [...point(100, 0), 20, 20],
      },
      edges: {},
      lanes: { work: rank === 0 ? [0, 0, 120, 20] : [0, 0, 20, 120] },
    };
    const dropped: string[] = [];
    const result = jointSketchPlacement(problem, original, (relation) =>
      dropped.push(relation.id),
    )!;
    expect(result).not.toBeNull();
    expect(dropped).toEqual(["sketch.a:b"]);
    // The lane permits b up to 100; a's forward gap starts it at 84.
    // Keep a routable gap, capped at the normal forward-arrow spacing.
    expect(result.nodes.a[rank] - result.nodes.b[rank]).toBe(minimumDistance);
    expect(
      checkObjectiveCertificate(
        normalizeRelations(result.system),
        result.terms,
        result.positions,
        result.certificate,
      ),
    ).toBe(true);
  },
);

test("keeps exact hand pins when both boxes were deliberately pinned to overlap", () => {
  const { problem, original } = fixture("down");
  problem.constraints.push(
    { kind: "pin", strength: "required", node: "a", position: [50, 50] },
    { kind: "pin", strength: "required", node: "b", position: [50, 50] },
  );
  const result = jointSketchPlacement(problem, original)!;
  expect(result).not.toBeNull();
  expect(result.nodes.a).toEqual([40, 40, 20, 20]);
  expect(result.nodes.b).toEqual([40, 40, 20, 20]);
});

test("keeps network and apiReset separate after dropping their book sketch rank order", async () => {
  const manual = bookMaps().find(({ id }) => id === "6-1")!.manual;
  const problem = buildProblem(sketchSource(manual), fontTableMeasurer.measure);
  const original = await elkEngine.place!(problem);
  const dropped: string[] = [];
  const result = jointSketchPlacement(problem, original, (relation) =>
    dropped.push(relation.id),
  )!;
  expect(result).not.toBeNull();
  expect(dropped).toContain("sketch.network:apiReset");
  expect(result.nodes.network[1]).toBeGreaterThanOrEqual(
    result.nodes.apiReset[1] + result.nodes.apiReset[3],
  );
  expect(
    checkObjectiveCertificate(
      normalizeRelations(result.system),
      result.terms,
      result.positions,
      result.certificate,
    ),
  ).toBe(true);
});
