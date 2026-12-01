import { expect, it } from "vitest";
import fc from "fast-check";
import { consistentChannels } from "../../src/layout/route/channel-coupling.js";
import { crossings, type Vec } from "../../src/layout/stages/plane.js";

type Routes = { id: string; points: number[][] }[];
const orders = (routes: Routes) => {
  const result = consistentChannels(routes);
  return result.components.flatMap((component) =>
    component.groups.map((index, at) => ({
      ...result.groups[index],
      order: component.orders![at],
    })),
  );
};

it("keeps a shared bend consistent when opposite joins conflict", () => {
  const groups = orders([
    {
      id: "a",
      points: [
        [-20, -20],
        [-20, 0],
        [0, 0],
        [0, 20],
        [-10, 20],
      ],
    },
    {
      id: "b",
      points: [
        [-20, 20],
        [-20, 0],
        [0, 0],
        [0, 20],
        [10, 20],
      ],
    },
  ]);
  expect(groups.map((g) => g.order.map((i) => g.segments[i].edge))).toEqual([
    ["a", "b"],
    ["b", "a"],
  ]);
});

it("adds no crossing when spacing compatible nested branches", () => {
  fc.assert(
    fc.property(
      fc.array(fc.record({ below: fc.boolean(), key: fc.integer() }), {
        minLength: 2,
        maxLength: 8,
      }),
      (sides) => {
        const routes = sides.map(({ below }, i) => ({
          id: String(i),
          points: [
            [10 + i * 10, below ? 100 : 0],
            [10 + i * 10, 50],
            [200 - i * 10, 50],
            [200 - i * 10, below ? 100 : 0],
          ],
        }));
        const [group] = orders(routes);
        const spaced = routes.map(({ points }, i) => {
          const y = 50 + group.order.indexOf(i) - (sides.length - 1) / 2;
          return [
            points[0],
            [points[1][0], y],
            [points[2][0], y],
            points[3],
          ] as Vec[];
        });
        for (let i = 0; i < spaced.length; i++)
          for (let j = i + 1; j < spaced.length; j++)
            expect(crossings(spaced[i], spaced[j])).toEqual([]);
        const permuted = routes
          .map((route, i) => ({ route, key: sides[i].key }))
          .sort((a, b) => a.key - b.key)
          .map(({ route }) => route);
        expect(consistentChannels(permuted)).toEqual(
          consistentChannels(routes),
        );
      },
    ),
  );
});

it("preserves all shared bends and ignores input order for conflicting branches", () => {
  fc.assert(
    fc.property(
      fc.array(fc.boolean(), { minLength: 2, maxLength: 6 }),
      (branches) => {
        const routes = branches.map((right, i) => ({
          id: String(i),
          points: [
            [-20, i % 2 ? 20 : -20],
            [-20, 0],
            [0, 0],
            [0, 20],
            [right ? 20 : -20, 20],
          ],
        }));
        const result = consistentChannels(routes);
        const assigned = new Map(
          result.components.flatMap((c) =>
            c.groups.map((index, at) => [index, c.orders![at]] as const),
          ),
        );
        for (const bend of result.bends) {
          const before = (side: typeof bend.horizontal) => {
            const order = assigned.get(side.group)!;
            return (
              order.indexOf(side.segments[0]) < order.indexOf(side.segments[1])
            );
          };
          expect(before(bend.horizontal) === before(bend.vertical)).toBe(
            bend.sameOrder,
          );
        }
        expect(consistentChannels([...routes].reverse())).toEqual(result);
      },
    ),
  );
});

it("relaxes opposite joins in a channel with a local constraint cycle", () => {
  const [group] = orders([
    {
      id: "through",
      points: [
        [0, 0],
        [100, 0],
      ],
    },
    {
      id: "switch",
      points: [
        [20, -20],
        [20, 0],
        [80, 0],
        [80, 20],
      ],
    },
  ]);
  expect(group.order.map((i) => group.segments[i].edge)).toEqual([
    "switch",
    "through",
  ]);
});

it("keeps compatible endpoint demands before relaxing opposite joins", () => {
  const routes = [
    {
      id: "a",
      points: [
        [40, 20],
        [80, 20],
        [80, 60],
        [40, 60],
      ],
    },
    {
      id: "b",
      points: [
        [0, 60],
        [60, 60],
        [60, 40],
      ],
    },
    {
      id: "c",
      points: [
        [80, 0],
        [80, 60],
        [40, 60],
        [40, 20],
      ],
    },
  ];
  const groups = orders(routes);
  const horizontal = groups.find((group) => group.axis === 0)!;
  // b leaves upwards before a reaches the shared bend: b must stay above a.
  expect(horizontal.order.map((i) => horizontal.segments[i].edge)).toEqual([
    "b",
    "a",
    "c",
  ]);
  expect(consistentChannels([...routes].reverse())).toEqual(
    consistentChannels(routes),
  );
});
