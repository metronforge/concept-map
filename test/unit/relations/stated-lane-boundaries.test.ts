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

// Skipping empty lanes leaves engine rectangles across the moved members.
for (const axis of [0, 1] as const) {
  const box = (start: number, size: number): Box =>
    axis === 0 ? [start, 0, size, 20] : [0, start, 20, size];
  for (const count of [1, 2])
    test.each([0, 8, 80])(
      `axis ${axis}: centre ${count} empty lanes with %s spare units`,
      (spare) => {
        const empties = Array.from({ length: count }, (_, k) => ({
          id: `empty${k}`,
          nodes: [],
          lead: 0,
          trail: 0,
        }));
        const lanes = [
          { id: "first", nodes: ["a"], lead: 20, trail: 20 },
          ...empties,
          { id: "last", nodes: ["b"], lead: 20, trail: 20 },
        ];
        const original: LayoutResult = {
          nodes: { a: box(20, 20), b: box(400, 20) },
          lanes: Object.fromEntries(
            lanes.map((l, k) => [l.id, box(k * 100, 100)]),
          ),
          edges: {},
        };
        const nodes = {
          a: box(-100, 20),
          b: box(-80 + count * 32 + spare, 20),
        };
        const out = grownLanes(original, lanes, nodes, axis);
        expect(out.empty0[axis]).toBe(-80 + spare / 2);
        for (let k = 0; k < count; k++) {
          expect(out[`empty${k}`][axis]).toBe(-80 + spare / 2 + k * 32);
          expect(out[`empty${k}`][axis + 2]).toBe(32);
        }
        for (let k = 1; k < lanes.length; k++) {
          const a = out[lanes[k - 1].id],
            b = out[lanes[k].id];
          expect(a[axis] + a[axis + 2]).toBeLessThanOrEqual(b[axis]);
        }
        expect(out.first[axis]).toBeLessThanOrEqual(-100);
        expect(out.first[axis] + out.first[axis + 2]).toBeGreaterThanOrEqual(
          -80,
        );
        expect(out.last[axis]).toBeLessThanOrEqual(nodes.b[axis]);
        expect(out.last[axis] + out.last[axis + 2]).toBeGreaterThanOrEqual(
          nodes.b[axis] + 20,
        );
      },
    );
  test(`axis ${axis}: exterior empty lanes move only when members need room`, () => {
    const lanes = [
      { id: "before", nodes: [], lead: 0, trail: 0 },
      { id: "middle", nodes: ["a"], lead: 20, trail: 20 },
      { id: "after", nodes: [], lead: 0, trail: 0 },
    ];
    const original: LayoutResult = {
      nodes: { a: box(100, 20) },
      lanes: { before: box(0, 32), middle: box(80, 60), after: box(200, 32) },
      edges: {},
    };
    expect(grownLanes(original, lanes, original.nodes, axis)).toEqual(
      original.lanes,
    );
    for (const start of [-100, 300]) {
      const out = grownLanes(original, lanes, { a: box(start, 20) }, axis);
      expect(out.before[axis] + out.before[axis + 2]).toBeLessThanOrEqual(
        out.middle[axis],
      );
      expect(out.middle[axis] + out.middle[axis + 2]).toBeLessThanOrEqual(
        out.after[axis],
      );
      expect(out.before[axis + 2]).toBeGreaterThanOrEqual(32);
      expect(out.after[axis + 2]).toBeGreaterThanOrEqual(32);
    }
  });
}
