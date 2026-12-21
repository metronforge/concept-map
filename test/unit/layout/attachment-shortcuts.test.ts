import { expect, test } from "vitest";
import { attachmentGeometry } from "@src/layout/route/channel-geometry.js";
import {
  channelPaths,
  type ChannelGraph,
} from "@src/layout/route/channel-layout.js";
import { shortenArrows } from "@src/layout/sketch-shortcuts.js";
import type { LayoutResult } from "@src/layout/types.js";
import { source } from "./same-rank-fixture.js";

// The outer track is at 27. The marker on C starts at 39, four units
// before the box. Only the shortcut beside that marker is admissible.
function shortcut(span: number, top = false) {
  const map = source();
  map.nodes.c = { label: "C", layer: "service" };
  map.callouts = { "1": ["c"] };
  const original: LayoutResult = {
    nodes: {
      a: [50, 20, 100, 36],
      b: [52, 220, 100, 36],
      c: [43, 120, 140, 36],
    },
    edges: {
      ab: {
        points: [
          [50, 38],
          [25, 38],
          [25, 70],
          [27, 70],
          [27, 238],
          [52, 238],
        ],
      },
    },
    lanes: {},
  };
  if (top) {
    for (const [id, [x, y, w, h]] of Object.entries(original.nodes))
      original.nodes[id] = [y, x, h, w];
    original.edges.ab.points = original.edges.ab.points
      .reverse()
      .map(([x, y]) => [y, x]);
  }
  const graph: ChannelGraph = {
    nodes: [],
    lanes: [],
    edges: [
      {
        id: "ab",
        from: top ? "b" : "a",
        to: top ? "a" : "b",
        label: { width: top ? 10 : span, height: top ? span : 10, text: "AB" },
      },
    ],
    geometry: attachmentGeometry(map),
    tracks: (problem, assemble) => assemble(channelPaths(problem)),
  };
  const result = shortenArrows(
    graph,
    original,
    2,
    (r) => r.edges.ab.points.length - 2,
    (_, next) => {
      const points = next.edges.ab.points;
      return (
        points[0][top ? 1 : 0] === (top ? 52 : 50) &&
        points.at(-1)![top ? 1 : 0] === (top ? 50 : 52)
      );
    },
  )!;
  return result.edges.ab;
}

test.each([false, true])(
  "a shortcut keeps its measured label inside the drawing (top %s)",
  (top) => {
    const edge = shortcut(18.5, top);
    const axis = top ? 1 : 0;
    expect(edge.label![axis]).toBeGreaterThanOrEqual(18.5 / 2);
    expect(edge.points).toHaveLength(4);
    expect(edge.points[1][axis]).toBeLessThan(39);
  },
);

test("keeping a label inside cannot put the turn through another node's marker", () => {
  const edge = shortcut(30);
  expect(edge.points[1][0]).toBe(27);
  expect(edge.label![0]).toBeLessThan(15);
});

test("a shortcut with room for its label keeps its existing track", () => {
  expect(shortcut(14).points[1][0]).toBe(27);
});
