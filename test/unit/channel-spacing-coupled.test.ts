import { expect, it } from "vitest";
import fc from "fast-check";
import { spacingOrders } from "../../src/layout/route/channel-spacing-order.js";
import { sharedBends } from "../../src/layout/route/channel-bends.js";

it("keeps all shared bend orders when endpoint demands conflict", () => {
  fc.assert(
    fc.property(
      fc.array(
        fc.array(fc.integer({ min: 1, max: 3 }), {
          minLength: 8,
          maxLength: 8,
        }),
        { minLength: 3, maxLength: 6 },
      ),
      (values) => {
        const routes = values
          .map((v, i) => ({
            id: String(i),
            points: Array.from({ length: 6 }, (_, j) => [
              v[Math.floor((j + 1) / 2)] * 20,
              v[4 + Math.floor(j / 2)] * 20,
            ]),
          }))
          .filter((r) =>
            r.points
              .slice(1)
              .every(
                (p, i) => p[0] !== r.points[i][0] || p[1] !== r.points[i][1],
              ),
          );
        const groups = spacingOrders(routes);
        expect(spacingOrders([...routes].reverse())).toEqual(groups);
        for (const bend of sharedBends(groups)) {
          const before = (side: typeof bend.horizontal) =>
            groups[side.group].order.indexOf(side.segments[0]) <
            groups[side.group].order.indexOf(side.segments[1]);
          expect(before(bend.horizontal) === before(bend.vertical)).toBe(
            bend.sameOrder,
          );
        }
      },
    ),
    { numRuns: 1000, seed: 136 },
  );
});

it("spaces conflicting joins without reversing their shared bends", () => {
  const routes = [
    {
      id: "a",
      points: [
        [60, 60],
        [40, 60],
        [40, 40],
        [60, 40],
        [60, 60],
        [20, 60],
      ],
    },
    {
      id: "b",
      points: [
        [20, 20],
        [60, 20],
        [60, 60],
        [40, 60],
        [40, 40],
        [60, 40],
      ],
    },
  ];
  const groups = spacingOrders(routes);
  expect(groups).toHaveLength(4);
  for (const bend of sharedBends(groups)) {
    const before = (side: typeof bend.horizontal) =>
      groups[side.group].order.indexOf(side.segments[0]) <
      groups[side.group].order.indexOf(side.segments[1]);
    expect(before(bend.horizontal) === before(bend.vertical)).toBe(
      bend.sameOrder,
    );
  }
});
