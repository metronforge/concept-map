import { expect, it } from "vitest";
import { routeJointSketch } from "../../../src/layout/route/joint-route.js";
import type { LayoutResult } from "../../../src/layout/types.js";

// Farther aligned targets need the outside slot when both attachments already
// lie on that side of the target. Reversing this order crosses the nearer route.
it.each(["right", "bottom", "left", "top"] as const)(
  "keeps the farther aligned target outside the nearer %s route",
  (side) => {
    const horizontal = side === "right" || side === "left";
    const reverse = side === "left" || side === "top";
    const point = ([x, y]: number[]): [number, number] => {
      const along = reverse ? 400 - x : x;
      return horizontal ? [along, y] : [y, along];
    };
    const box = (x: number, y: number): [number, number, number, number] => {
      const [a, b] = point([reverse ? x + 40 : x, y]);
      return [a, b, 40, 40];
    };
    const original: LayoutResult = {
      nodes: { a: box(20, 60), near: box(140, 60), far: box(240, 60) },
      lanes: {},
      edges: {
        near: { points: [point([60, 95]), point([140, 80])] },
        far: { points: [point([60, 85]), point([240, 80])] },
      },
    };
    const graph = {
      nodes: [],
      lanes: [],
      edges: [
        { id: "near", from: "a", to: "near" },
        { id: "far", from: "a", to: "far" },
      ],
    };
    const saved = structuredClone(original);
    const routed = routeJointSketch(
      graph,
      original,
      original.nodes,
      [480, 480],
    )!;
    expect(routed).not.toBeNull();
    expect(routed.edges.near.points[0]).toEqual(point([60, 85]));
    expect(routed.edges.far.points[0]).toEqual(point([60, 95]));
    expect(routed.nodes).toEqual(original.nodes);
    expect(original).toEqual(saved);
  },
);

it.each([
  ["opposite outside slots", 65, 75, 60, 75, 65],
  ["slots spanning the target", 70, 90, 60, 70, 90],
  ["a slot on the target centre", 80, 70, 60, 80, 70],
  ["diagonal targets", 95, 85, 140, 95, 85],
] as const)(
  "handles %s without adding attachments",
  (_, near, far, y, wantNear, wantFar) => {
    const original: LayoutResult = {
      nodes: {
        a: [20, 60, 40, 40],
        near: [140, y, 40, 40],
        far: [240, y, 40, 40],
      },
      lanes: {},
      edges: {
        near: {
          points: [
            [60, near],
            [140, y + 20],
          ],
        },
        far: {
          points: [
            [60, far],
            [240, y + 20],
          ],
        },
      },
    };
    const graph = {
      nodes: [],
      lanes: [],
      edges: [
        { id: "near", from: "a", to: "near" },
        { id: "far", from: "a", to: "far" },
      ],
    };
    const routed = routeJointSketch(
      graph,
      original,
      original.nodes,
      [480, 480],
    )!;
    expect(routed).not.toBeNull();
    expect(routed.edges.near.points[0]).toEqual([60, wantNear]);
    expect(routed.edges.far.points[0]).toEqual([60, wantFar]);
  },
);
