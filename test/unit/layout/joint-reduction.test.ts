import { expect, test } from "vitest";
import {
  reduceJointSketch,
  restoreJointCoordinates,
} from "../../../src/layout/relations/joint-reduction";
import { normalizeRelations } from "../../../src/layout/relations/normalize";
import { satisfies } from "../../../src/layout/relations/check-witness";
import type { RelationSystem } from "../../../src/layout/relations/types";

function fixture(): RelationSystem {
  return {
    variables: ["x.a", "y.a", "x.b", "y.b"].map((id) => ({ id, size: 0 })),
    anchors: [
      { id: "pin.x", variable: "x.a", position: -2 / 64 },
      { id: "pin.y", variable: "y.a", position: 3 / 64 },
    ],
    relations: [
      { id: "fixed.x", from: "x.a", to: "x.b", kind: "equal", gap: 1 / 64 },
      { id: "lower.y", from: "y.a", to: "y.b", kind: "minimum", gap: 1 / 64 },
      { id: "upper.y", from: "y.b", to: "y.a", kind: "minimum", gap: -3 / 64 },
    ],
  };
}

test("substitutes only equal two-sided bounds and counts boxes, not anchors", () => {
  const reduced = reduceJointSketch(fixture(), ["a", "b"])!;
  expect(reduced.graph.variables).toEqual(["y.b"]);
  expect(reduced.counts).toEqual({
    fixedCoordinates: 3,
    freeCoordinates: 1,
    fixedBoxes: 1,
    freeBoxes: 1,
  });
  expect(restoreJointCoordinates(reduced, [0, 5])).toEqual([0, -2, 3, -1, 5]);
});

test("reduced feasible placements are exactly the original feasible placements", () => {
  const system = fixture();
  const graph = normalizeRelations(system);
  const reduced = reduceJointSketch(system, ["a", "b"])!;
  for (let y = -5; y <= 10; y++) {
    const original = [0, -2, 3, -1, y];
    const feasible = y >= 4 && y <= 6;
    expect(satisfies(reduced.graph, [0n, BigInt(y)])).toBe(feasible);
    expect(satisfies(graph, original.map(BigInt))).toBe(feasible);
    expect(restoreJointCoordinates(reduced, [0, y])).toEqual(original);
  }
});

test("keeps one-sided and unbounded coordinates free", () => {
  const system = fixture();
  system.relations = system.relations.slice(0, 2);
  system.anchors = system.anchors.slice(0, 1);
  const reduced = reduceJointSketch(system, ["a", "b"])!;
  expect(reduced.graph.variables).toEqual(["y.a", "y.b"]);
  expect(reduced.counts).toEqual({
    fixedCoordinates: 2,
    freeCoordinates: 2,
    fixedBoxes: 0,
    freeBoxes: 2,
  });
  expect(satisfies(reduced.graph, [0n, 0n, 0n])).toBe(false);
  expect(satisfies(reduced.graph, [0n, -100n, 100n])).toBe(true);
});

test("propagates two-sided fixing without a direct anchor on the box", () => {
  const system = fixture();
  system.relations[2].gap = -1 / 64;
  const reduced = reduceJointSketch(system, ["a", "b"])!;
  expect(reduced.graph.variables).toEqual([]);
  expect(reduced.graph.edges).toEqual([]);
  expect(restoreJointCoordinates(reduced, [0])).toEqual([0, -2, 3, -1, 4]);
  expect(reduced.counts.fixedBoxes).toBe(2);
});

test("rejects contradictions before attempting fixed substitution", () => {
  const system = fixture();
  system.relations[2].gap = 0;
  expect(reduceJointSketch(system, ["a", "b"])).toBeNull();
});

test("retains free-to-free edges, sizes and source ids without changing input", () => {
  const system = fixture();
  system.anchors = system.anchors.slice(0, 1);
  system.variables[1].size = 7 / 64;
  const before = structuredClone(system);
  const reduced = reduceJointSketch(system, ["a", "b"])!;
  expect(reduced.graph.variables).toEqual(["y.a", "y.b"]);
  expect(reduced.graph.sizes).toEqual([7, 0]);
  expect(reduced.graph.edges).toEqual([
    {
      from: 1,
      to: 2,
      weight: 1,
      source: { kind: "relation", id: "lower.y", reverse: false },
    },
    {
      from: 2,
      to: 1,
      weight: -3,
      source: { kind: "relation", id: "upper.y", reverse: false },
    },
  ]);
  expect(system).toEqual(before);
});

test.each([[1, 5], [0, 5 / 64], [0], [0, Infinity]])(
  "rejects malformed reduced ticks %j",
  (...positions) => {
    const reduced = reduceJointSketch(fixture(), ["a", "b"])!;
    expect(() => restoreJointCoordinates(reduced, positions)).toThrow(
      RangeError,
    );
  },
);

test("excludes lane variables from fixed box counts", () => {
  const system = fixture();
  system.variables.push({ id: "x.lane", size: 10 });
  system.anchors.push({ id: "lane", variable: "x.lane", position: 20 });
  const reduced = reduceJointSketch(system, ["a", "b"])!;
  expect(reduced.counts).toEqual({
    fixedCoordinates: 4,
    freeCoordinates: 1,
    fixedBoxes: 1,
    freeBoxes: 1,
  });
});
