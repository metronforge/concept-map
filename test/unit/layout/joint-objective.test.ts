import { expect, test } from "vitest";
import type { LayoutProblem } from "../../../src/layout/problem";
import { jointSketchObjective } from "../../../src/layout/relations/joint-objective";
import { jointSketchProblem } from "../../../src/layout/relations/joint-preferences";
import { optimiseJointSketch } from "../../../src/layout/relations/joint-optimise";
import { checkObjectiveCertificate } from "../../../src/layout/relations/check-objective";
import { normalizeRelations } from "../../../src/layout/relations/normalize";
import { objectiveCost } from "../../../src/layout/relations/objective";
import type { ArrowTerm } from "../../../src/layout/relations/objective";
import type { RelationSystem } from "../../../src/layout/relations/types";

function fixture(): RelationSystem {
  return {
    variables: ["x.a", "y.a", "x.b", "y.b"].map((id) => ({ id, size: 0 })),
    anchors: [
      { id: "pin.x", variable: "x.a", position: -2 / 64 },
      { id: "pin.y", variable: "y.a", position: 3 / 64 },
    ],
    relations: [
      { id: "x.lower", from: "x.a", to: "x.b", kind: "minimum", gap: 1 / 64 },
      { id: "x.upper", from: "x.b", to: "x.a", kind: "minimum", gap: -4 / 64 },
      { id: "y.lower", from: "y.a", to: "y.b", kind: "minimum", gap: 1 / 64 },
      { id: "y.upper", from: "y.b", to: "y.a", kind: "minimum", gap: -3 / 64 },
    ],
  };
}
const terms: ArrowTerm[] = [
  { from: 3, to: 0, offset: -2, weight: 3 },
  { from: 4, to: 0, offset: -6, weight: 3 },
  { from: 1, to: 3, offset: 0, weight: 1 },
  { from: 2, to: 4, offset: 0, weight: 1 },
  { from: 1, to: 0, offset: 0, weight: 2 },
  { from: 2, to: 0, offset: 0, weight: 2 },
];

test("builds weighted centre offsets and preferred pins on both axes", () => {
  const system = fixture();
  system.variables.forEach((v, i) => {
    v.size = [3, 5, 2, 2][i] / 64;
  });
  const graph = normalizeRelations(system);
  const problem: LayoutProblem = {
    nodes: [],
    groups: [],
    edges: [{ id: "ab", from: "a", to: "b" }],
    constraints: [
      { kind: "mainPath", strength: "preferred", edges: ["ab"] },
      { kind: "pin", strength: "preferred", node: "a", position: [0, 0] },
      {
        kind: "pin",
        strength: "preferred",
        node: "b",
        position: [4 / 64, 7 / 64],
      },
      { kind: "pin", strength: "required", node: "b", position: [0, 0] },
    ],
  };
  expect(jointSketchObjective(problem, graph, { pin: 3, arrow: 2 })).toEqual([
    { from: 1, to: 3, weight: 8, offset: 0 },
    { from: 1, to: 0, weight: 3, offset: 1 },
    { from: 3, to: 0, weight: 3, offset: -3 },
    { from: 2, to: 4, weight: 8, offset: 1 },
    { from: 2, to: 0, weight: 3, offset: 2 },
    { from: 4, to: 0, weight: 3, offset: -6 },
  ]);
});

test.each([-1, 0.5, Infinity, Number.MAX_SAFE_INTEGER])(
  "rejects inexact objective weights %s",
  (arrow) => {
    const problem: LayoutProblem = {
      nodes: [],
      groups: [],
      edges: [{ id: "ab", from: "a", to: "b" }],
      constraints: [],
    };
    expect(() =>
      jointSketchObjective(problem, normalizeRelations(fixture()), {
        pin: 1,
        arrow,
      }),
    ).toThrow(RangeError);
  },
);

test("certifies the restored two-axis optimum including fixed-term cost", () => {
  const system = fixture();
  const before = structuredClone({ system, terms });
  const result = optimiseJointSketch(system, terms, ["a", "b"])!;
  expect(result.positions).toEqual([0, -2, 3, 2, 6]);
  expect(result.counts).toEqual({
    fixedCoordinates: 2,
    freeCoordinates: 2,
    fixedBoxes: 1,
    freeBoxes: 1,
  });
  expect(objectiveCost(terms, result.positions)).toBe(17n);
  expect(
    checkObjectiveCertificate(
      normalizeRelations(system),
      terms,
      result.positions,
      result.certificate,
    ),
  ).toBe(true);
  // Exhaust every feasible placement independently of the optimiser.
  for (let x = -1; x <= 2; x++)
    for (let y = 4; y <= 6; y++) {
      expect(objectiveCost(terms, [0, -2, 3, x, y]) >= 17n).toBe(true);
    }
  expect({ system, terms }).toEqual(before);
});

test("rejects altered final coordinates, slopes and hard-bound flows", () => {
  const system = fixture();
  const graph = normalizeRelations(system);
  const result = optimiseJointSketch(system, terms, ["a", "b"])!;
  const positions = [...result.positions];
  positions[3]--;
  expect(
    checkObjectiveCertificate(graph, terms, positions, result.certificate),
  ).toBe(false);
  const slopes = [...result.certificate.slopes];
  slopes[4] = 0;
  expect(
    checkObjectiveCertificate(graph, terms, result.positions, {
      ...result.certificate,
      slopes,
    }),
  ).toBe(false);
  const flows = result.certificate.flows.map(() => 0);
  expect(
    checkObjectiveCertificate(graph, terms, result.positions, {
      ...result.certificate,
      flows,
    }),
  ).toBe(false);
});

test("lifts a certificate through indirectly fixed coordinates with no free variables", () => {
  const system = fixture();
  system.relations[0].kind = "equal";
  system.relations[2].kind = "equal";
  const result = optimiseJointSketch(system, terms, ["a", "b"])!;
  expect(result.positions).toEqual([0, -2, 3, -1, 4]);
  expect(result.counts.freeCoordinates).toBe(0);
  expect(objectiveCost(terms, result.positions)).toBe(27n);
  expect(
    checkObjectiveCertificate(
      normalizeRelations(system),
      terms,
      result.positions,
      result.certificate,
    ),
  ).toBe(true);
});

test("rejects contradictory hard relations before optimisation", () => {
  const system = fixture();
  system.relations[1].gap = 0;
  expect(optimiseJointSketch(system, terms, ["a", "b"])).toBeNull();
});

test("certifies a feasible joint placement without objective terms", () => {
  const system = fixture();
  const result = optimiseJointSketch(system, [], ["a", "b"])!;
  expect(
    checkObjectiveCertificate(
      normalizeRelations(system),
      [],
      result.positions,
      result.certificate,
    ),
  ).toBe(true);
});

test.each(["down", "right"] as const)(
  "%s certifies the joint relation builder's placement",
  (direction) => {
    const problem: LayoutProblem = {
      nodes: ["a", "b"].map((id) => ({ id, width: 20, height: 20 })),
      groups: [],
      edges: [{ id: "ab", from: "a", to: "b" }],
      constraints: [
        { kind: "direction", strength: "preferred", direction },
        { kind: "pin", strength: "preferred", node: "a", position: [10, 10] },
        { kind: "pin", strength: "preferred", node: "b", position: [110, 110] },
      ],
    };
    const system = jointSketchProblem(problem, {
      nodes: { a: [0, 0, 20, 20], b: [100, 100, 20, 20] },
      edges: {},
      lanes: {},
    })!;
    const graph = normalizeRelations(system);
    const objective = jointSketchObjective(problem, graph, {
      pin: 10,
      arrow: 1,
    });
    const result = optimiseJointSketch(system, objective, ["a", "b"])!;
    const positions = Object.fromEntries(
      graph.variables.map((id, i) => [id, result.positions[i + 1]]),
    );
    expect([
      positions["x.a"],
      positions["y.a"],
      positions["x.b"],
      positions["y.b"],
    ]).toEqual([0, 0, 6400, 6400]);
    expect(
      checkObjectiveCertificate(
        graph,
        objective,
        result.positions,
        result.certificate,
      ),
    ).toBe(true);
  },
);

test("preserves free-to-free bounds and the global minimum across weight choices", () => {
  const system = fixture();
  system.variables.push({ id: "x.c", size: 0 });
  system.relations.push(
    { id: "bc", from: "x.b", to: "x.c", kind: "minimum", gap: 1 / 64 },
    { id: "ca", from: "x.c", to: "x.a", kind: "minimum", gap: -6 / 64 },
  );
  const graph = normalizeRelations(system);
  for (const weight of [0, 1, 4]) {
    const objective = [...terms, { from: 5, to: 0, offset: -1, weight }];
    const result = optimiseJointSketch(system, objective, ["a", "b", "c"])!;
    let best: bigint | undefined;
    for (let x = -1; x <= 2; x++)
      for (let y = 4; y <= 6; y++)
        for (let c = x + 1; c <= 4; c++) {
          const cost = objectiveCost(objective, [0, -2, 3, x, y, c]);
          if (best === undefined || cost < best) best = cost;
        }
    expect(objectiveCost(objective, result.positions)).toBe(best);
    expect(
      checkObjectiveCertificate(
        graph,
        objective,
        result.positions,
        result.certificate,
      ),
    ).toBe(true);
  }
});
