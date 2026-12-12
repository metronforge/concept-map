import { afterEach, expect, test, vi } from "vitest";
import fc from "fast-check";
import * as cycle from "../../../src/layout/math/cycle-witness.js";
import * as flow from "../../../src/layout/math/flow-place.js";
import * as state from "../../../src/layout/math/state-place.js";
import { mixedInput } from "../../../src/layout/math/mixed-input.js";
import type { MixedFarkasWitness } from "../../../src/layout/math/mixed-rows.js";
import type {
  RelationGraph,
  RelationSystem,
} from "../../../src/layout/math/types.js";
import {
  placeModel,
  targets,
} from "../../../src/layout/relations/axis-point.js";
import type { AxisSearch } from "../../../src/layout/relations/stated-relax.js";
import type {
  AxisModel,
  Box,
} from "../../../src/layout/relations/stated-types.js";

afterEach(() => vi.restoreAllMocks());

function trial(system: RelationSystem) {
  const boxes: Record<string, Box> = {};
  for (const { id, size } of system.variables) boxes[id] = [0, 0, size, 1];
  const search: AxisSearch = {
    accepted: [],
    subjects: [],
    deferrable: false,
    options: {
      axis: "x",
      boxes,
      engine: true,
      authored: [],
      released: new Set(),
      deferred: new Set(),
      input: {
        boxes,
        direction: "right",
        rankGap: 0,
        crossGap: 0,
        lanes: [],
        pins: [],
        sameRank: [],
      },
    },
  };
  const model: AxisModel = {
    system,
    rows: [],
    relationOrigins: new Map(),
    rowOrigins: [],
    rowIds: [],
  };
  return { search, model };
}

// The last bound closes a positive cycle through the reverse of an equality.
// The anchor belongs to another component and the parallel loose bound is spare.
function example(gap: number) {
  return trial({
    variables: ["a", "b", "c"].map((id) => ({ id, size: 1 })),
    anchors: [{ id: "pin", variable: "a", position: 0 }],
    relations: [
      { id: "equal", from: "b", to: "c", kind: "equal", gap: 1 },
      { id: "loose", from: "b", to: "c", kind: "minimum", gap: -1 },
      { id: "test", from: "b", to: "c", kind: "minimum", gap },
    ],
  });
}

test("a positive cycle names only the contradictory bounds and skips placeInState", () => {
  const general = vi.spyOn(state, "placeInState");
  const { search, model } = example(1 + 1 / 64);
  const result = placeModel(search, model, new Set());
  expect(general).not.toHaveBeenCalled();
  expect(result).toEqual({
    status: "contradictory",
    proof: {
      bounds: [0n, 0n, 0n, 1n, 0n, 1n].map((numerator) => ({
        numerator,
        denominator: 1n,
      })),
      equalities: [],
    },
  });
});

// Keep the same feasible system with a zero-weight cycle. Mask the flow
// certificate for just one call, then add a genuine three-coordinate row.
test("a flow point skips fallback, an uncertified point and a mixed row use it", () => {
  const { search, model } = example(1);
  const general = vi.spyOn(state, "placeInState");
  const attempt = vi.spyOn(flow, "placeByFlow");
  const witness = vi.spyOn(cycle, "cycleWitness");
  const steady = new Set(["a"]);
  const run = () => placeModel(search, model, steady);
  expect(run()?.status).toBe("feasible");
  expect(attempt).toHaveBeenCalledTimes(1);
  expect(witness).not.toHaveBeenCalled();
  expect(general).not.toHaveBeenCalled();

  attempt.mockReturnValue(null);
  expect(run()?.status).toBe("feasible");
  expect(attempt).toHaveBeenCalledTimes(2);
  expect(witness).toHaveBeenCalledTimes(1);
  expect(general).toHaveBeenCalledTimes(1);
  const { graph, rows } = mixedInput(model.system, []);
  const pulls = targets(search);
  expect(general).toHaveBeenCalledWith(graph, rows, pulls, steady, 2_000);

  model.rows.push({
    kind: "linear",
    terms: [
      { variable: "a", coefficient: 1 },
      { variable: "b", coefficient: -2 },
      { variable: "c", coefficient: 1 },
    ],
    constant: 0,
  });
  expect(run()?.status).toBe("feasible");
  expect(attempt).toHaveBeenCalledTimes(2);
  expect(witness).toHaveBeenCalledTimes(1);
  expect(general).toHaveBeenCalledTimes(2);
});

// Replay the original bounds in graph order, including the origin, without
// using the producer's predecessor chain or its rational arithmetic.
function checkProof(graph: RelationGraph, proof: MixedFarkasWitness) {
  expect(proof.equalities).toEqual([]);
  expect(proof.bounds).toHaveLength(graph.edges.length);
  const coefficients = Array<bigint>(graph.variables.length + 1).fill(0n);
  let sum = 0n;
  for (const [i, { from, to, weight }] of graph.edges.entries()) {
    const { numerator, denominator } = proof.bounds[i];
    expect(denominator).toBe(1n);
    expect([0n, 1n]).toContain(numerator);
    coefficients[to] += numerator;
    coefficients[from] -= numerator;
    sum += BigInt(weight) * numerator;
  }
  expect(coefficients.every((c) => c === 0n)).toBe(true);
  expect(sum).toBeGreaterThan(0n);
}

const ticks = fc.integer({ min: -32, max: 32 }).map((t) => t / 64);
const systems = fc.integer({ min: 1, max: 5 }).chain((n) => {
  const names = Array.from({ length: n }, (_, i) => "v" + i);
  const variable = fc.constantFrom(...names);
  return fc.record({
    variables: fc.constant(names.map((id) => ({ id, size: 1 / 64 }))),
    anchors: fc.array(fc.record({ variable, position: ticks }), {
      minLength: 1,
      maxLength: 3,
    }),
    relations: fc.array(
      fc.record({
        from: variable,
        to: variable,
        gap: ticks,
        kind: fc.constantFrom("minimum" as const, "equal" as const),
        size: fc.option(variable, { nil: undefined }),
      }),
      { maxLength: 10 },
    ),
  });
});

test("difference trials agree with direct state placement and prove every contradiction", () => {
  const seen = new Set<string>();
  fc.assert(
    fc.property(systems, ({ variables, anchors, relations }) => {
      const { search, model } = trial({
        variables,
        anchors: anchors.map((a, i) => ({ ...a, id: "pin" + i })),
        relations: relations.map((r, i) => ({ ...r, id: "row" + i })),
      });
      const { graph, rows } = mixedInput(model.system, []);
      const steady = new Set<string>();
      const expected = state.placeInState(
        graph,
        rows,
        targets(search),
        steady,
        2_000,
      );
      const actual = placeModel(search, model, steady);
      expect(actual?.status).toBe(expected?.status);
      if (actual) seen.add(actual.status);
      if (actual?.status === "contradictory") checkProof(graph, actual.proof);
    }),
    { numRuns: 200, seed: 402 },
  );
  expect(seen).toEqual(new Set(["feasible", "contradictory"]));
});
