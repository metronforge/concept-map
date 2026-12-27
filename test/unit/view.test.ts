import { fc, test } from "@fast-check/vitest";
import { expect } from "vitest";
import { boundsOf, viewOffset, viewScale } from "../../src/model/view.js";

const length = fc.double({ min: 1, max: 5000, noNaN: true });
const size = fc.record({ width: length, height: length });
const part = fc.double({ min: 0, max: 1, noNaN: true });

test.prop([size, size, fc.array(size, { maxLength: 6 })])(
  "a scenario has one scale, readable or whole",
  (drawing, frame, regions) => {
    const whole = viewScale(drawing, frame);
    expect(whole).toBeLessThanOrEqual(1);
    expect(drawing.width * whole).toBeLessThanOrEqual(frame.width + 1e-6);
    expect(drawing.height * whole).toBeLessThanOrEqual(frame.height + 1e-6);

    const scale = viewScale(drawing, frame, regions);
    if (whole >= 0.8) {
      expect(scale).toBe(whole);
      return;
    }
    expect(scale).toBeGreaterThanOrEqual(0.6);
    expect(scale).toBeLessThanOrEqual(1);
    for (const region of regions) {
      const own = viewScale(region, frame);
      if (own < 0.6) continue;
      expect(region.width * scale).toBeLessThanOrEqual(frame.width + 1e-6);
      expect(region.height * scale).toBeLessThanOrEqual(frame.height + 1e-6);
    }
  },
);

test("a step that cannot fit does not make the others smaller", () => {
  const drawing = { width: 3000, height: 400 };
  const frame = { width: 800, height: Infinity };
  const near = { width: 1000, height: 100 };
  const far = { width: 2900, height: 100 };
  expect(viewScale(drawing, frame, [near, far])).toBe(0.8);
  expect(viewScale(drawing, frame, [far])).toBe(0.6);
  expect(viewScale(drawing, frame, [])).toBe(0.6);
});

test.prop([length, length, part, part, part, part, part])(
  "the offset shows a region that fits and stays inside the drawing",
  (drawing, frame, start, size, nodeStart, nodeSize, scrolled) => {
    const region = {
      start: start * drawing,
      size: size * (1 - start) * drawing,
    };
    const node = {
      start: region.start + nodeStart * region.size,
      size: nodeSize * (1 - nodeStart) * region.size,
    };
    const reach = Math.max(0, drawing - frame);
    const before = scrolled * reach;
    const after = viewOffset(region, node, before, frame, drawing);
    expect(after).toBeGreaterThanOrEqual(0);
    expect(after).toBeLessThanOrEqual(reach);
    const shown = region.size <= frame ? region : node;
    if (shown.size <= frame) {
      expect(after).toBeLessThanOrEqual(shown.start + 0.51);
      expect(after + frame).toBeGreaterThanOrEqual(
        shown.start + shown.size - 0.51,
      );
    }
    expect(viewOffset(region, node, after, frame, drawing)).toBe(after);
  },
);

test("bounds keep the margin inside the drawing", () => {
  const drawing = { width: 100, height: 80 };
  const boxes = [
    { x: 10, y: 30, width: 20, height: 10 },
    { x: 60, y: 35, width: 30, height: 20 },
  ];
  expect(boundsOf(boxes, 24, drawing)).toEqual({
    x: 0,
    y: 6,
    width: 100,
    height: 73,
  });
  expect(boundsOf([], 24, drawing)).toBeUndefined();
});
