import { expect, it } from "vitest";
import { orderJointPorts } from "../../../src/layout/route/joint-port-order.js";

type Input = Parameters<typeof orderJointPorts>[0];

// The near route can stay on the centre line. The far route must pass outside
// its box, so assigning that route the centre slot forces an avoidable crossing.
it.each(["right", "bottom", "left", "top"] as const)(
  "orders pure fans at a %s centre slot in both arrow directions",
  (side) => {
    const horizontal = side === "right" || side === "left";
    const reverse = side === "left" || side === "top";
    const point = (x: number, y: number): [number, number] =>
      horizontal ? [reverse ? 400 - x : x, y] : [y, reverse ? 400 - x : x];
    const box = (x: number): [number, number, number, number] => [
      ...point(reverse ? x + 40 : x, 60),
      40,
      40,
    ];
    const nodes = { a: box(20), near: box(140), far: box(240) };
    const opposite = {
      right: "left",
      bottom: "top",
      left: "right",
      top: "bottom",
    } as const;
    for (const incoming of [false, true]) {
      const edges: Input["edges"] = ["near", "far"].map((id) => {
        const a = {
          id: "a",
          kind: "node" as const,
          point: point(60, id === "near" ? 95 : 80),
          sides: [side],
        };
        const b = {
          id,
          kind: "node" as const,
          point: point(id === "near" ? 140 : 240, 80),
          sides: [opposite[side]],
        };
        return { id, from: incoming ? b : a, to: incoming ? a : b };
      });
      const input = { nodes: [], edges };
      const saved = structuredClone(nodes);
      orderJointPorts(input, nodes);
      const end = incoming ? "to" : "from";
      expect(edges[0][end].point).toEqual(point(60, 80));
      expect(edges[1][end].point).toEqual(point(60, 95));
      const other = incoming ? "from" : "to";
      expect(edges[0][other].point).toEqual(point(140, 80));
      expect(edges[1][other].point).toEqual(point(240, 80));
      expect(nodes).toEqual(saved);
    }
  },
);

it.each(["mixed arrows", "opposite attachment across centre"])(
  "preserves centre slots with %s",
  (condition) => {
    const nodes: Parameters<typeof orderJointPorts>[1] = {
      a: [20, 60, 40, 40],
      near: [140, 60, 40, 40],
      far: [240, 60, 40, 40],
    };
    const edges: Input["edges"] = ["near", "far"].map((id) => {
      const a = {
        id: "a",
        kind: "node" as const,
        point: [60, id === "near" ? 95 : 80] as [number, number],
        sides: ["right"] as const,
      };
      const b = {
        id,
        kind: "node" as const,
        point: [
          id === "near" ? 140 : 240,
          condition === "mixed arrows" ? 80 : 70,
        ] as [number, number],
        sides: ["left"] as const,
      };
      return condition === "mixed arrows" && id === "far"
        ? { id, from: b, to: a }
        : { id, from: a, to: b };
    });
    const input = { nodes: [], edges };
    const before = structuredClone(input);
    orderJointPorts(input, nodes);
    expect(input).toEqual(before);
  },
);
