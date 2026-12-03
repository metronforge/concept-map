import { expect, test } from "vitest";
import { grownLanes } from "../../../src/layout/relation-lanes.js";
import type { LayoutResult } from "../../../src/layout/types.js";

type Box = [number, number, number, number];
for (const axis of [0, 1] as const) {
  const box = (start: number, size: number): Box =>
    axis === 0 ? [start, 0, size, 20] : [0, start, 20, size];
  const original: LayoutResult = {
    nodes: { a: box(20, 20), b: box(80, 20) },
    lanes: { first: box(0, 60), second: box(60, 60) },
    edges: {},
  };
  const lanes = [
    { id: "first", nodes: ["a"], lead: 20, trail: 20 },
    { id: "second", nodes: ["b"], lead: 20, trail: 20 },
  ];
  test.each([0, 24, 40])(
    `axis ${axis}: fit lane boundaries around gap %s without overlapping`,
    (gap) => {
      const nodes = { a: box(20, 20), b: box(40 + gap, 20) };
      const out = grownLanes(original, lanes, nodes, axis);
      const end = out.first[axis] + out.first[axis + 2];
      expect(end).toBe(40 + gap / 2);
      expect(out.second[axis]).toBe(end);
      expect(out.first[axis]).toBe(0);
      expect(out.second[axis] + out.second[axis + 2]).toBe(80 + gap);
    },
  );
}
