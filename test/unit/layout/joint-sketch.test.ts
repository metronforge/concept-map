import { expect, test } from "vitest";
import type { LayoutProblem } from "../../../src/layout/problem";
import type { LayoutResult } from "../../../src/layout/types";
import { jointSketchRelations } from "../../../src/layout/relations/joint-sketch";
import { solveRelations } from "../../../src/layout/relations/solve";
import { checkRelations } from "../../../src/layout/relations/check";

function fixture(direction: "down" | "right") {
  const problem: LayoutProblem = {
    nodes: [
      { id: "a", width: 20, height: 30 },
      { id: "b", width: 40, height: 50 },
    ],
    edges: [{ id: "ab", from: "a", to: "b" }],
    groups: [],
    constraints: [{ kind: "direction", strength: "preferred", direction }],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 0, 20, 30], b: [100, 100, 40, 50] },
    edges: {},
    lanes: {},
  };
  return { problem, original };
}

function positions(problem: LayoutProblem, original: LayoutResult) {
  const system = jointSketchRelations(problem, original);
  const result = solveRelations(system);
  expect(checkRelations(system, result)).toBe(true);
  if (result.status === "contradictory") throw new Error("Unexpected cycle");
  return Object.fromEntries(
    result.placements.map((p) => [p.variable, p.position]),
  );
}

test.each(["down", "right"] as const)(
  "%s uses each required centre pin on both axes",
  (direction) => {
    const { problem, original } = fixture(direction);
    problem.constraints = [
      ...problem.constraints,
      { kind: "pin", strength: "required", node: "a", position: [50, 75] },
    ];
    const values = positions(problem, original);
    expect(values["x.a"]).toBe(40);
    expect(values["y.a"]).toBe(60);
    expect(values[direction === "right" ? "x.b" : "y.b"]).toBe(
      direction === "right" ? 124 : 154,
    );
  },
);

test.each(["down", "right"] as const)(
  "%s retains forward gaps and ignores free arrows",
  (direction) => {
    const { problem, original } = fixture(direction);
    const rank = direction === "right" ? "x.b" : "y.b";
    expect(positions(problem, original)[rank]).toBe(
      direction === "right" ? 84 : 94,
    );
    problem.constraints = [
      ...problem.constraints,
      { kind: "free", strength: "preferred", edge: "ab" },
    ];
    expect(positions(problem, original)[rank]).toBe(0);
  },
);

test.each(["down", "right"] as const)(
  "%s separates overlapping ranks using the cross-axis box size",
  (direction) => {
    const { problem, original } = fixture(direction);
    problem.edges = [];
    original.nodes.b =
      direction === "right" ? [0, 100, 40, 50] : [100, 0, 40, 50];
    const values = positions(problem, original);
    expect(values[direction === "right" ? "y.b" : "x.b"]).toBe(
      direction === "right" ? 46 : 36,
    );
    expect(values[direction === "right" ? "x.b" : "y.b"]).toBe(0);
  },
);

test.each(["down", "right"] as const)(
  "%s retains lane headings and rejects a pin outside the lane",
  (direction) => {
    const { problem, original } = fixture(direction);
    problem.nodes = [{ ...problem.nodes[0], lane: "work" }];
    problem.edges = [];
    problem.groups = [{ id: "work", label: { width: 20, height: 12 } }];
    original.nodes = { a: [20, 40, 20, 30] };
    original.lanes = { work: [10, 15, 100, 120] };
    const values = positions(problem, original);
    expect([values["x.a"], values["y.a"]]).toEqual(
      direction === "right" ? [20, 15] : [10, 40],
    );
    problem.constraints = [
      ...problem.constraints,
      {
        kind: "pin",
        strength: "required",
        node: "a",
        position: [200, 200],
        path: "pin.a",
      },
    ];
    const system = jointSketchRelations(problem, original);
    const result = solveRelations(system);
    expect(result.status).toBe("contradictory");
    expect(checkRelations(system, result)).toBe(true);
    if (result.status !== "contradictory") throw new Error("Expected cycle");
    expect(result.cycle.some((source) => source.id.endsWith("pin.a"))).toBe(
      true,
    );
  },
);

test("building and solving joint bounds leaves the engine input unchanged", () => {
  const { problem, original } = fixture("down");
  const before = structuredClone({ problem, original });
  positions(problem, original);
  expect({ problem, original }).toEqual(before);
});

test("an empty joint problem still has checked origins on both axes", () => {
  const values = positions(
    { nodes: [], edges: [], groups: [], constraints: [] },
    { nodes: {}, edges: {}, lanes: {} },
  );
  expect(values).toEqual({ "x.$cross-origin": 0, "y.$rank-origin": 0 });
});
