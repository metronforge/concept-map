import fc from "fast-check";
import { expect, it, vi } from "vitest";
import { besideRoute } from "../../src/layout/geometry.js";
import { routeChannel } from "../../src/layout/route/channel.js";
import { channelInput } from "../../src/layout/route/channel-input.js";
import { routeChannelLayout } from "../../src/layout/route/channel-layout.js";
import * as search from "../../src/layout/route/channel-search.js";
import type {
  LayoutGraph,
  LayoutPoint,
  LayoutResult,
} from "../../src/layout/types.js";

// A gap of zero puts a wall against the starting port. With room on
// either side the arrow can turn around the wall.
function problem(gaps: number[]) {
  const nodes: LayoutResult["nodes"] = {};
  const edges = gaps.map((gap, i) => {
    const y = 10 + 30 * i;
    const id = "edge" + i,
      from = "a" + i,
      to = "b" + i;
    nodes[from] = [0, y, 10, 10];
    nodes[to] = [60, y, 10, 10];
    nodes["wall" + i] = [10 + gap, y, 10, 10];
    return { id, from, to, label: i % 2 ? undefined : { width: 8, height: 4 } };
  });
  const graph: LayoutGraph = { nodes: [], lanes: [], edges };
  const original: LayoutResult = {
    nodes,
    lanes: {},
    edges: {
      untouched: {
        points: [
          [0, 0],
          [0, 1],
        ],
      },
    },
  };
  const sides = Object.fromEntries(
    edges.map(({ id }) => [id, { from: "right", to: "left" } as const]),
  );
  const input = channelInput(graph, original, nodes, sides)!;
  const viewBox: LayoutPoint = [80, 30 * gaps.length];
  return { graph, original, nodes, viewBox, input };
}

function layoutOf({
  graph,
  original,
  nodes,
  viewBox,
  input,
}: ReturnType<typeof problem>) {
  return routeChannelLayout(graph, original, nodes, viewBox, input);
}

it("searches only the first arrow if its port is blocked", () => {
  const sample = problem([0, 15, 10]);
  const shortest = vi.spyOn(search, "shortestChannel");
  try {
    expect(layoutOf(sample)).toBeNull();
    expect(shortest).toHaveBeenCalledTimes(1);
  } finally {
    shortest.mockRestore();
  }
});

it("keeps the successful prefix and the failure, and searches past it by default", () => {
  const { input, viewBox } = problem([5, 0, 20]);
  const channels = { ...input, viewBox };
  const all = routeChannel(channels);
  expect(all).toEqual([
    { id: "edge0", points: expect.any(Array) },
    { id: "edge1", failure: "no channel path" },
    { id: "edge2", points: expect.any(Array) },
  ]);
  expect(routeChannel(channels, { stopOnFailure: true })).toEqual(
    all.slice(0, 2),
  );
});

// Assemble the old layout from the full search, including labels and
// untouched edges, without going through the early-stop caller.
function fullLayout({
  graph,
  original,
  input,
  viewBox,
}: ReturnType<typeof problem>) {
  const routes = routeChannel({ ...input, viewBox });
  expect(routes).toHaveLength(graph.edges.length);
  const edges = { ...original.edges };
  for (const route of routes) {
    if (!route.points) return null;
    const { label } = graph.edges.find((e) => e.id === route.id)!;
    const points = route.points as LayoutPoint[];
    edges[route.id] = label
      ? { points, label: besideRoute(points, label.width, label.height) }
      : { points };
  }
  return { ...original, edges };
}

it("matches full channel search on open and blocked layouts", () => {
  const gap = fc.oneof(fc.constant(0), fc.integer({ min: 1, max: 39 }));
  fc.assert(
    fc.property(fc.array(gap, { minLength: 1, maxLength: 4 }), (gaps) => {
      const sample = problem(gaps);
      const expected = fullLayout(sample);
      expect(expected === null).toBe(gaps.includes(0));
      expect(layoutOf(sample)).toStrictEqual(expected);
    }),
    { seed: 410, numRuns: 100 },
  );
});
