import { expect, test } from "vitest";
import { acceptScopedSameRank } from "../../../src/layout/same-rank-boundary.js";
import { alignSameRank } from "../../../src/layout/same-rank.js";
import { problemGraph } from "../../../src/layout/build-problem.js";
import type { Constraint, LayoutProblem } from "../../../src/layout/problem.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { rankRelations } from "../../../src/layout/relations/rank.js";
import { checkRelations } from "../../../src/layout/relations/check.js";
import { routeMoved } from "../../../src/layout/route/channel-moved.js";
import {
  hint as routingHint,
  routingFixture,
} from "./same-rank-routing-fixture.js";

function hint(
  nodes: string[],
  strength: "required" | "preferred",
  index: number,
): Constraint {
  return {
    kind: "sameRank",
    nodes,
    strength,
    origin: "stated",
    path: `layout.hints[${index}]`,
  };
}
function fixture(hints: Constraint[]) {
  const problem: LayoutProblem = {
    nodes: ["a", "b", "c"].map((id) => ({ id, width: 40, height: 20 })),
    edges: [{ id: "ab", from: "a", to: "b" }],
    groups: [],
    constraints: [
      { kind: "direction", direction: "down", strength: "preferred" },
      ...hints,
    ],
  };
  const placed: LayoutResult = {
    nodes: { a: [0, 0, 40, 20], b: [0, 84, 40, 20], c: [100, 168, 40, 20] },
    edges: {
      ab: {
        points: [
          [20, 20],
          [20, 84],
        ],
      },
    },
    lanes: {},
  };
  return { problem, placed, graph: problemGraph(problem) };
}
// These cases isolate relation selection; route safety has separate real-check tests.
const inspectRelationsOnly = () => [];

function run(hints: Constraint[]) {
  const { problem, placed, graph } = fixture(hints);
  return alignSameRank(problem, graph, placed, 64, 32, inspectRelationsOnly);
}

test("required conflicts retain the checked cycle and name the hint and arrow", () => {
  const { problem, graph, placed } = fixture([hint(["a", "b"], "required", 4)]);
  const outcome = alignSameRank(
    problem,
    graph,
    placed,
    64,
    32,
    inspectRelationsOnly,
  );
  expect(outcome.status).toBe("contradictory");
  if (outcome.status !== "contradictory") throw new Error(outcome.status);
  expect(
    checkRelations(rankRelations(problem, placed.nodes, 64), outcome),
  ).toBe(true);
  expect(outcome.message).toContain("layout.hints[4]");
  expect(outcome.message).toContain("edges.ab");
  expect(outcome.sum).toBe(84);
});

test("dropping a conflicting preferred hint retains the exact engine result and reason", () => {
  const preferred = hint(["a", "b"], "preferred", 2);
  const { problem, graph, placed } = fixture([preferred]);
  const outcome = alignSameRank(
    problem,
    graph,
    placed,
    64,
    32,
    inspectRelationsOnly,
  );
  expect(outcome.status).toBe("determined");
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result).toBe(placed);
  expect(outcome.dropped).toHaveLength(1);
  expect(outcome.dropped[0].hint).toEqual(preferred);
  expect(outcome.dropped[0].reason).toBe("contradiction");
  expect(outcome.dropped[0].conflicts).toEqual([
    "layout.hints[2].nodes[1]",
    "edges.ab",
  ]);
  if (outcome.dropped[0].reason !== "contradiction")
    throw new Error("Expected a cycle");
  expect(
    checkRelations(
      rankRelations(problem, placed.nodes, 64),
      outcome.dropped[0].witness,
    ),
  ).toBe(true);
});

test("a graph-local preferred conflict is reported as unsupported without a source proof", async () => {
  const { problem, placed, graph } = fixture([
    hint(["a", "b"], "preferred", 2),
  ]);
  const outcome = alignSameRank(
    problem,
    graph,
    placed,
    64,
    32,
    inspectRelationsOnly,
  );
  const published = await acceptScopedSameRank(outcome, "fixture");
  expect(published.result).toBe(placed);
  expect(published.unsupported).toEqual([
    expect.objectContaining({
      path: "layout.hints[2]",
      reason: "unsupported",
      conflicts: ["layout.hints[2].nodes[1]", "edges.ab"],
    }),
  ]);
  expect(published.unsupported[0]).not.toHaveProperty("witness");
});

test("a later required hint wins over an incompatible earlier preference", () => {
  const outcome = run([
    hint(["a", "c"], "preferred", 0),
    hint(["b", "c"], "required", 1),
  ]);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result.nodes.a).toEqual([0, 0, 40, 20]);
  expect(outcome.result.nodes.b).toEqual([0, 168, 40, 20]);
  expect(outcome.dropped.map((d) => d.hint.path)).toEqual(["layout.hints[0]"]);
  expect(outcome.dropped[0].conflicts).toContain("layout.hints[1].nodes[1]");
});

test("incompatible preferred hints keep the first and discard only the later one", () => {
  const outcome = run([
    hint(["a", "c"], "preferred", 0),
    hint(["b", "c"], "preferred", 1),
  ]);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result.nodes.a[1]).toBe(168);
  expect(outcome.result.nodes.b[1]).toBe(252);
  expect(outcome.result.nodes.c[1]).toBe(168);
  expect(outcome.dropped.map((d) => d.hint.path)).toEqual(["layout.hints[1]"]);
});

test("a rejected preference does not prevent a later compatible preference", () => {
  const outcome = run([
    hint(["a", "b"], "preferred", 0),
    hint(["b", "c"], "preferred", 1),
  ]);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result.nodes.a).toEqual([0, 0, 40, 20]);
  expect(outcome.result.nodes.b[1]).toBe(168);
  expect(outcome.result.nodes.c[1]).toBe(168);
  expect(outcome.dropped.map((d) => d.hint.path)).toEqual(["layout.hints[0]"]);
});

test("compatible overlapping groups are accepted without mutating inputs", () => {
  const { problem, graph, placed } = fixture([
    hint(["b", "c"], "required", 0),
    hint(["c", "b"], "preferred", 1),
  ]);
  const before = structuredClone({ problem, graph, placed });
  const outcome = alignSameRank(
    problem,
    graph,
    placed,
    64,
    32,
    inspectRelationsOnly,
  );
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.dropped).toEqual([]);
  expect(outcome.result.nodes.b[1]).toBe(168);
  expect(outcome.result.edges.ab.points.at(-1)).toEqual([20, 168]);
  expect({ problem, graph, placed }).toEqual(before);
});

test("moved same-rank arrows use channel routes before stretching", () => {
  const { problem, graph, original } = routingFixture([
    routingHint(["a", "c"], "required"),
  ]);
  const outcome = alignSameRank(problem, graph, original, 64, 32, () => []);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  const bounds: [number, number] = [
    Math.max(
      ...Object.values(outcome.result.nodes).map((box) => box[0] + box[2]),
    ) + 20,
    Math.max(
      ...Object.values(outcome.result.nodes).map((box) => box[1] + box[3]),
    ) + 20,
  ];
  const channel = routeMoved(graph, original, outcome.result.nodes, bounds);
  expect(channel).not.toBeNull();
  expect(outcome.result.edges.ab).toEqual(channel!.edges.ab);
});

test("alignment keeps moved boxes when no arrow touches them", () => {
  const { problem, graph, original } = routingFixture([
    routingHint(["s", "t"], "required"),
  ]);
  const outcome = alignSameRank(problem, graph, original, 64, 32, () => []);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result.nodes.s[0]).toBe(400);
});

test("no same-rank hints preserve the exact placement and routes", () => {
  const { problem, graph, placed } = fixture([]);
  expect(alignSameRank(problem, graph, placed, 64, 32, () => [])).toEqual({
    status: "determined",
    result: placed,
    dropped: [],
  });
  const outcome = alignSameRank(
    problem,
    graph,
    placed,
    64,
    32,
    inspectRelationsOnly,
  );
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result).toBe(placed);
});

test("unpathed internal hints keep original constraint indices after priority selection", () => {
  const { path: _first, ...preferred } = hint(["a", "c"], "preferred", 0);
  const { path: _second, ...required } = hint(["b", "c"], "required", 1);
  const outcome = run([preferred, required]);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.dropped[0].hint.path).toBe("constraints[1]");
  expect(outcome.dropped[0].conflicts).toContain("constraints[2].nodes[1]");
});

test("a free arrow does not turn an otherwise compatible group into a conflict", () => {
  const outcome = run([
    hint(["a", "b"], "required", 0),
    { kind: "free", edge: "ab", strength: "preferred" },
  ]);
  if (outcome.status !== "determined") throw new Error(outcome.status);
  expect(outcome.result.nodes.a[1]).toBe(84);
  expect(outcome.result.nodes.b[1]).toBe(84);
  expect(outcome.dropped).toEqual([]);
});
