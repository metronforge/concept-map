import { expect, test } from "vitest";
import fc from "fast-check";
import { placeByFlow } from "../../../../src/layout/math/flow-place.js";
import { placeInState } from "../../../../src/layout/math/state-place.js";
import type { RelationGraph } from "../../../../src/layout/math/types.js";
import type { Target } from "../../../../src/layout/math/placement-state.js";
import type { Rational } from "../../../../src/layout/math/rational.js";

const source = { kind: "relation" as const, id: "r", reverse: false };

function graphOf(
  n: number,
  bounds: readonly [number, number, number][],
): RelationGraph {
  const variables = Array.from({ length: n }, (_, i) => `v${i}`);
  return {
    variables,
    sizes: variables.map(() => 0),
    edges: bounds.map(([from, to, weight]) => ({ from, to, weight, source })),
  };
}

const cost = (point: readonly Rational[], targets: readonly Target[]) =>
  targets.reduce((sum, { target, weight }, i) => {
    const { numerator, denominator } = point[i]!;
    const value = numerator / denominator;
    return sum + weight * (value > target ? value - target : target - value);
  }, 0n);

// Difference bounds between up to six boxes and the origin (vertex 0), with
// an L1 target per box. Bounds are kept loose enough to stay feasible often.
const systems = fc.integer({ min: 1, max: 6 }).chain((n) =>
  fc.record({
    n: fc.constant(n),
    bounds: fc.array(
      fc.tuple(
        fc.integer({ min: 0, max: n }),
        fc.integer({ min: 0, max: n }),
        fc.integer({ min: -200, max: 200 }),
      ),
      { maxLength: 10 },
    ),
    targets: fc.array(
      fc.tuple(fc.integer({ min: -300, max: 300 }), fc.constantFrom(1n, 16n)),
      { minLength: n, maxLength: n },
    ),
  }),
);

test("flow mode reaches the optimum of the general path, in whole ticks", () => {
  fc.assert(
    fc.property(systems, ({ n, bounds, targets: pulls }) => {
      const graph = graphOf(
        n,
        bounds.filter(([from, to]) => from !== to),
      );
      const targets = pulls.map(([target, weight], i) => ({
        coordinate: `v${i}`,
        target: BigInt(target),
        weight,
      }));
      const flow = placeByFlow(graph, targets);
      const general = placeInState(graph, [], targets, new Set(), 2_000);
      if (!general) return;
      if (general.status !== "feasible") {
        expect(flow).toBeNull();
        return;
      }
      expect(flow).not.toBeNull();
      for (const { numerator, denominator } of flow!)
        expect(numerator % denominator).toBe(0n);
      for (const { from, to, weight } of graph.edges) {
        const at = (v: number) =>
          v ? flow![v - 1]!.numerator / flow![v - 1]!.denominator : 0n;
        expect(at(to) - at(from)).toBeGreaterThanOrEqual(BigInt(weight));
      }
      expect(cost(flow!, targets)).toBe(cost(general.point, targets));
    }),
    { numRuns: 200 },
  );
});

test("contradicting bounds leave the explanation to the general path", () => {
  const graph = graphOf(1, [
    [0, 1, 10],
    [1, 0, -5],
  ]);
  expect(
    placeByFlow(graph, [{ coordinate: "v0", target: 0n, weight: 1n }]),
  ).toBeNull();
});
