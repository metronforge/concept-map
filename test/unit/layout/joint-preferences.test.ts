import { expect, test } from "vitest";
import type { LayoutProblem } from "../../../src/layout/problem";
import type { LayoutResult } from "../../../src/layout/types";
import { jointSketchProblem } from "../../../src/layout/relations/joint-preferences";
import { checkRelations } from "../../../src/layout/relations/check";
import { solveRelations } from "../../../src/layout/relations/solve";
import { sketchConflicts } from "../../../src/layout/sketch-conflicts";

function fixture(direction: "down" | "right", sameRank = false) {
  const rank = direction === "right" ? 0 : 1;
  const point = (cross: number, along: number): [number, number] =>
    rank === 0 ? [along, cross] : [cross, along];
  const problem: LayoutProblem = {
    nodes: ["a", "b", "c"].map((id) => ({ id, width: 20, height: 20 })),
    edges: [],
    groups: [],
    constraints: [
      { kind: "direction", strength: "preferred", direction },
      ...["a", "b", "c"].map((node, i) => ({
        kind: "pin" as const,
        strength: "preferred" as const,
        node,
        path: `pins.${node}`,
        position: point(i * 100 + 10, sameRank ? 10 : i * 100 + 10),
      })),
    ],
  };
  const original: LayoutResult = {
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id, i) => [
        id,
        [...point((2 - i) * 100, sameRank ? 0 : (2 - i) * 100), 20, 20],
      ]),
    ),
    edges: {},
    lanes: {},
  };
  return {
    problem,
    original,
    rank: rank === 0 ? "x" : "y",
    cross: rank === 0 ? "y" : "x",
  };
}

function checked(problem: LayoutProblem, original: LayoutResult) {
  const system = jointSketchProblem(problem, original);
  expect(system).not.toBeNull();
  const result = solveRelations(system!);
  expect(checkRelations(system!, result)).toBe(true);
  expect(result.status).not.toBe("contradictory");
  if (result.status === "contradictory") throw new Error("Unexpected cycle");
  return {
    system: system!,
    positions: new Map(result.placements.map((p) => [p.variable, p.position])),
  };
}

test.each(["down", "right"] as const)(
  "%s follows order between distinct sketch ranks",
  (direction) => {
    const { problem, original, rank } = fixture(direction);
    const { positions } = checked(problem, original);
    expect(
      positions.get(`${rank}.b`)! - positions.get(`${rank}.a`)!,
    ).toBeGreaterThanOrEqual(84);
    expect(
      positions.get(`${rank}.c`)! - positions.get(`${rank}.b`)!,
    ).toBeGreaterThanOrEqual(84);
  },
);

test.each(["down", "right"] as const)(
  "%s combines shared ranks and reversed within-rank order",
  (direction) => {
    const { problem, original, rank, cross } = fixture(direction, true);
    const { system, positions } = checked(problem, original);
    expect(
      new Set(["a", "b", "c"].map((id) => positions.get(`${rank}.${id}`))).size,
    ).toBe(1);
    expect(
      positions.get(`${cross}.b`)! - positions.get(`${cross}.a`)!,
    ).toBeGreaterThanOrEqual(36);
    expect(
      positions.get(`${cross}.c`)! - positions.get(`${cross}.b`)!,
    ).toBeGreaterThanOrEqual(36);
    expect(system.relations.some((r) => r.id.includes("separate.b:a"))).toBe(
      false,
    );
  },
);

test.each(["down", "right"] as const)(
  "%s drops only the rank order in a checked forward-arrow cycle",
  (direction) => {
    const { problem, original, rank } = fixture(direction);
    problem.edges = [{ id: "ba", from: "b", to: "a" }];
    const reports = sketchConflicts(problem);
    const system = jointSketchProblem(problem, original, reports.record)!;
    const result = solveRelations(system);
    expect(checkRelations(system, result)).toBe(true);
    expect(result.status).not.toBe("contradictory");
    expect(system.relations.some((r) => r.id === `${rank}.sketch.a:b`)).toBe(
      false,
    );
    expect(system.relations.some((r) => r.id === `${rank}.sketch.b:c`)).toBe(
      true,
    );
    expect(system.relations.some((r) => r.id === `${rank}.edges.ba`)).toBe(
      true,
    );
    expect(reports.hints.map((h) => h.node).sort()).toEqual(["a", "b"]);
    expect(reports.hints[0].conflicts).toEqual(
      expect.arrayContaining(["pins.a", "pins.b", "edges.ba"]),
    );
  },
);

test.each(["down", "right"] as const)(
  "%s reports shared-rank conflicts and preserves the forward bound",
  (direction) => {
    const { problem, original, rank } = fixture(direction, true);
    // Put b on a later engine rank, while the sketch requests equality.
    original.nodes.b[direction === "right" ? 0 : 1] = 100;
    problem.edges = [{ id: "ab", from: "a", to: "b" }];
    const reports = sketchConflicts(problem);
    const system = jointSketchProblem(problem, original, reports.record)!;
    expect(checkRelations(system, solveRelations(system))).toBe(true);
    expect(system.relations.some((r) => r.id === `${rank}.edges.ab`)).toBe(
      true,
    );
    expect(reports.hints.some((h) => h.conflicts?.includes("edges.ab"))).toBe(
      true,
    );
  },
);

test("hard contradictions remain failures without dropping required relations", () => {
  const { problem, original } = fixture("down");
  problem.constraints.push(
    { kind: "sameRank", strength: "required", nodes: ["a", "b"] },
    { kind: "pin", strength: "required", node: "a", position: [10, 10] },
    { kind: "pin", strength: "required", node: "b", position: [110, 110] },
  );
  expect(jointSketchProblem(problem, original)).toBeNull();
});

test("building preferences leaves the problem and engine drawing unchanged", () => {
  const { problem, original } = fixture("right", true);
  const before = structuredClone({ problem, original });
  checked(problem, original);
  expect({ problem, original }).toEqual(before);
});

test("a conflicting within-rank pair restores its original engine separation", () => {
  const { problem, original } = fixture("down", true);
  problem.nodes = problem.nodes.slice(0, 2);
  problem.constraints = problem.constraints.filter(
    (c) => c.kind !== "pin" || c.node !== "c",
  );
  delete original.nodes.c;
  problem.constraints.push({
    kind: "pin",
    strength: "required",
    node: "a",
    position: [210, 10],
  });
  // The lane fixes b; the engine separates it from the required pin a.
  problem.nodes[1].lane = "work";
  problem.groups = [{ id: "work", label: { width: 0, height: 0 } }];
  original.lanes.work = [100, 0, 20, 100];
  const reports = sketchConflicts(problem);
  const system = jointSketchProblem(problem, original, reports.record)!;
  const result = solveRelations(system);
  expect(result.status).not.toBe("contradictory");
  expect(checkRelations(system, result)).toBe(true);
  expect(system.relations).toContainEqual({
    id: "x.separate.b:a",
    from: "x.b",
    to: "x.a",
    kind: "minimum",
    gap: 16,
    size: "x.b",
  });
  expect(system.relations.some((r) => r.id === "x.sketch.a:b")).toBe(false);
  expect(reports.hints.map((h) => h.node).sort()).toEqual(["a", "b"]);
  expect(reports.hints[0].conflicts).toContain("lanes.work");
});

test("missing preferred pins add no sketch relations", () => {
  const { problem, original } = fixture("down");
  problem.constraints = problem.constraints.filter((c) => c.kind !== "pin");
  const { system } = checked(problem, original);
  expect(system.relations.some((r) => r.id.includes("sketch."))).toBe(false);
});
