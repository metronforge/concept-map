import * as graphObjective from "../../../src/layout/relations/check-objective.js";
import * as objective from "../../../src/layout/math/objective-verifier.js";
import { expect, test, vi } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { layout } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { SameRankRoutingError } from "../../../src/layout/errors.js";
import { alignSameRank } from "../../../src/layout/same-rank.js";
import { problemGraph } from "../../../src/layout/build-problem.js";
import type { Constraint, LayoutProblem } from "../../../src/layout/problem.js";
import type { LayoutResult } from "../../../src/layout/types.js";

const engineStart = "no routable placement found from the engine drawing";

function diagnose(constraints: Constraint[], cY = 0) {
  const original: LayoutResult = {
    nodes: {
      a: [0, 0, 40, 20],
      b: [100, 300, 40, 20],
      c: [200, cY, 40, 20],
    },
    edges: {},
    lanes: {},
  };
  const problem: LayoutProblem = {
    nodes: Object.keys(original.nodes).map((id) => ({
      id,
      width: 40,
      height: 20,
    })),
    edges: [],
    groups: [],
    constraints,
  };
  // Isolate diagnostic attribution from the inspector's contact detection.
  const outcome = alignSameRank(
    problem,
    problemGraph(problem),
    original,
    64,
    32,
    () => ["blocked"],
  );
  if (outcome.status !== "routing-failed") throw new Error(outcome.status);
  return outcome.message;
}

function pin(
  node: string,
  position: [number, number],
  strength: "required" | "preferred",
  path?: string,
): Constraint {
  return { kind: "pin", node, position, strength, ...(path ? { path } : {}) };
}

const movingPin = pin("b", [420, 310], "required", "layout.hints[0]");

test("book 2-4: name the required pin blocking other arrows and explain the engine start", async () => {
  const source = sketchSource(bookMaps().find((m) => m.id === "2-4")!.manual);
  source.layout!.hints = [
    { ...source.layout!.hints![0], strength: "required" },
  ];
  const prove = vi.spyOn(objective, "verifyObjectiveLower");
  const checkProposal = vi.spyOn(graphObjective, "checkObjectiveCertificate");
  try {
    await layout(source, dagreEngine);
    throw new Error("Expected a routing failure");
  } catch (error) {
    expect(error).toBeInstanceOf(SameRankRoutingError);
    const failure = error as SameRankRoutingError;
    expect(failure.message).toContain("layout.hints[0]");
    expect(failure.message).toContain(engineStart);
    expect(failure.data.conflicts).toEqual(["collect", "blocked", "again"]);
    expect(prove).not.toHaveBeenCalled();
    expect(checkProposal.mock.results.some(({ value }) => value === true)).toBe(
      true,
    );
  } finally {
    prove.mockRestore();
    checkProposal.mockRestore();
  }
});

for (const [name, position] of [
  ["x", [320, 10]],
  ["y", [220, 110]],
] as const) {
  test(`name an isolated required pin moved on ${name}`, () => {
    const message = diagnose([
      pin("c", [...position], "required", "layout.hints[4]"),
    ]);
    expect(message).toContain("layout.hints[4]");
    expect(message).toContain("blocked");
  });
}

for (const [strength, position, named] of [
  ["required", [320, 10], true],
  ["preferred", [320, 10], false],
  ["required", [220, 10], false],
] as const) {
  test(`${strength} pin at ${position}: name it only if it moved its box`, () => {
    const message = diagnose([
      movingPin,
      pin("c", [...position], strength, "layout.hints[1]"),
    ]);
    expect(message.includes("layout.hints[1]")).toBe(named);
    expect(message).toContain("layout.hints[0]");
  });
}

for (const [cY, named] of [
  [0, false],
  [120, true],
] as const) {
  test(`same-rank group with c at ${cY}: name groups that moved boxes`, () => {
    const message = diagnose(
      [
        movingPin,
        {
          kind: "sameRank",
          nodes: ["a", "c"],
          strength: "required",
          path: "layout.hints[1]",
        },
      ],
      cY,
    );
    expect(message.includes("layout.hints[1]")).toBe(named);
  });
}

for (const strength of ["required", "preferred"] as const) {
  test(`a ${strength} pin on a box moved by a group: only required pins drive alignment`, () => {
    const message = diagnose(
      [
        movingPin,
        pin("a", [20, 130], strength, "layout.hints[1]"),
        {
          kind: "sameRank",
          nodes: ["a", "c"],
          strength: "required",
          path: "layout.hints[2]",
        },
      ],
      120,
    );
    expect(message.includes("layout.hints[1]")).toBe(strength === "required");
    expect(message).toContain("layout.hints[2]");
  });
}

test("internal pins without source paths name their original constraint index", () => {
  expect(diagnose([pin("c", [320, 10], "required")])).toContain(
    "constraints[0]",
  );
});

test("unattributed movement explains the engine start without an empty hint list", () => {
  // The pin already holds, but the engine's arrow gap needs repair.
  const problem: LayoutProblem = {
    nodes: ["a", "b"].map((id) => ({ id, width: 40, height: 20 })),
    edges: [{ id: "ab", from: "a", to: "b" }],
    groups: [],
    constraints: [pin("a", [20, 10], "required", "layout.hints[0]")],
  };
  const original: LayoutResult = {
    nodes: { a: [0, 0, 40, 20], b: [0, 30, 40, 20] },
    edges: {
      ab: {
        points: [
          [20, 20],
          [20, 30],
        ],
      },
    },
    lanes: {},
  };
  const outcome = alignSameRank(
    problem,
    problemGraph(problem),
    original,
    64,
    32,
    () => ["ab"],
  );
  expect(outcome.status).toBe("routing-failed");
  if (outcome.status !== "routing-failed") throw new Error(outcome.status);
  expect(outcome.message).toContain(engineStart);
  expect(outcome.message).not.toContain("Cannot route hints :");
  expect(outcome.message).not.toContain("layout.hints[0]");
});
