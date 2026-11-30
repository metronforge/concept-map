import { expect, test } from "vitest";
import type { LayoutProblem } from "../../../src/layout/problem";
import type { LayoutResult } from "../../../src/layout/types";
import { jointSketchPlacement } from "../../../src/layout/relations/joint-placement";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective";
import { normalizeRelations } from "../../../src/layout/relations/normalize";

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
