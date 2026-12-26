import { expect, test } from "vitest";
import * as fc from "fast-check";
import {
  channelStepLimit,
  consistentChannels,
  coupleChannels,
} from "../../src/layout/route/channel-coupling.js";
import { spaceChannels } from "../../src/layout/route/channel-spacing.js";
import * as reference from "./fixtures/channel-coupling-reference.js";

const path = fc
  .tuple(
    fc.integer({ min: -1, max: 1 }),
    fc.integer({ min: -1, max: 1 }),
    fc.boolean(),
    fc.array(fc.constantFrom(-2, -1, 1, 2), { minLength: 1, maxLength: 5 }),
  )
  .map(([x, y, swap, moves]) => {
    const points = [[x, y]];
    for (const [i, move] of moves.entries()) {
      const [a, b] = points.at(-1)!;
      points.push((i % 2 === 0) === swap ? [a + move, b] : [a, b + move]);
    }
    return points;
  });

test("pair propagation preserves both original enumeration orders", () => {
  fc.assert(
    fc.property(fc.array(path, { maxLength: 5 }), (paths) => {
      const routes = paths.map((points, i) => ({ id: `e${i}`, points }));
      expect(coupleChannels(routes)).toEqual(reference.coupleChannels(routes));
      const sorted = consistentChannels(routes);
      expect(sorted).toEqual(reference.consistentChannels(routes));
      expect(consistentChannels([...routes].reverse())).toEqual(sorted);
    }),
    { numRuns: 2500, seed: 538 },
  );
});

test("lengthy components exhaust the step budget deterministically", () => {
  const routes = Array.from({ length: 350 }, (_, i) => ({
    id: `e${i}`,
    points: [
      [0, 0],
      [10, 0],
    ],
  }));
  const steps: number[] = [];
  const before = consistentChannels(routes, (n) => steps.push(n));
  const after = consistentChannels([...routes].reverse(), (n) => steps.push(n));
  expect(steps).toEqual([channelStepLimit, channelStepLimit]);
  expect(before).toEqual(after);
  expect(before.components).toEqual([{ groups: [0], orders: null }]);
  const edges = routes.map(({ id, points }) => ({
    id,
    from: {
      id: "source",
      kind: "frame" as const,
      point: points[0],
      sides: ["right"],
    },
    to: {
      id: "target",
      kind: "frame" as const,
      point: points[1],
      sides: ["left"],
    },
  }));
  expect(
    spaceChannels({ nodes: [], viewBox: [20, 20], edges }, routes),
  ).toEqual(routes);
});
