import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../src/schema";
import { derive, initialState, renderSvg } from "../../src/index";
import { laneGeometry } from "../../src/schema/heading-positions";
import { needsWidthPass } from "../../src/layout/width";
import { check, checkHeadings } from "../../src/layout/index";
import { resolvedFixture } from "./fixtures/map";

// Catches a hard-coded origin or using the origin as the displayed width.
test.each([
  [300, 200],
  [-40, -20, 300, 200],
  [40, 20, 300, 200],
  [0, 0, 300, 200],
])("renders viewport %j without moving map coordinates", (...viewBox) => {
  const map = ResolvedMapSchema.parse({ ...resolvedFixture(), viewBox });
  const frame = derive(map, initialState);
  const html = renderSvg(map, { frame });
  const bounds = viewBox.length === 2 ? [0, 0, ...viewBox] : viewBox;
  expect(html).toContain(`viewBox="${bounds.join(" ")}"`);
  expect(html).toContain('width="457.14285714285717"');
  expect(frame).toEqual(derive(resolvedFixture(), initialState));
  expect(needsWidthPass(map, 20)).toBe(true);
  expect(needsWidthPass(map, 40)).toBe(false);
});

test.each([
  [-40, -20, 0, 200],
  [-40, -20, 300, 0],
  [-40, -20, -1, 200],
  [-40, -20, 300, -1],
  [0, 0, 300],
  [Infinity, 0, 300, 200],
  [0, NaN, 300, 200],
])("rejects invalid viewport %j", (...viewBox) => {
  expect(
    ResolvedMapSchema.safeParse({ ...resolvedFixture(), viewBox }).success,
  ).toBe(false);
});

test("lane defaults follow the display origin and width", () => {
  const map = ResolvedMapSchema.parse({
    ...resolvedFixture(),
    viewBox: [-40, -20, 300, 200],
  });
  const lane = { label: "Lane", layer: "client", y: -10, h: 100 };
  expect(laneGeometry(lane, map)).toEqual({
    box: [-34, -10, 288, 100],
    text: [-24, 6],
  });
  expect(laneGeometry({ ...lane, x: 50, w: 60 }, map).box).toEqual([
    50, -10, 60, 100,
  ]);
});

test.each([
  [1e9 - 100, 0, 200, 200],
  [0, 1e9 - 100, 200, 200],
  [-1e9 - 1, 0, 200, 200],
  [0, -1e9 - 1, 200, 200],
])("rejects unsupported viewport edges %j", (...viewBox) => {
  const map = ResolvedMapSchema.parse({
    ...resolvedFixture(),
    viewBox,
  });
  expect(() => check(map, map)).toThrow(/viewBox.*outside/);
});

// Independent oracle: translation changes only the viewport coordinates,
// never its physical width or the derived player state.
test("generated viewport origins preserve width and player state", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: -1000, max: 1000 }),
      fc.integer({ min: 1, max: 1000 }),
      fc.integer({ min: 1, max: 1000 }),
      (x, y, w, h) => {
        const base = resolvedFixture();
        const map = ResolvedMapSchema.parse({ ...base, viewBox: [x, y, w, h] });
        const svg = renderSvg(map);
        expect(svg).toContain(`viewBox="${x} ${y} ${w} ${h}"`);
        expect(svg).toContain(`width="${(w * 16) / 10.5}"`);
        expect(derive(map, initialState)).toEqual(derive(base, initialState));
      },
    ),
  );
});

test("checks lane containment using the viewport default origin", () => {
  const map = resolvedFixture();
  map.viewBox = [-100, 0, 200, 200];
  map.nodes.a.box = [-80, 10, 50, 30];
  map.nodes.b.box = [-80, 100, 50, 30];
  const verdict = () =>
    check(map, map).constraints.find((c) => c.kind === "lanes");
  expect(verdict()?.holds).toBe(true);
  map.nodes.a.box[0] = -110;
  expect(verdict()?.holds).toBe(false);
});

test("estimates heading overlap from the viewport origin", () => {
  const map = resolvedFixture();
  map.viewBox = [-40, -80, 300, 300];
  map.lanes.client = { ...map.lanes.client, x: -30, y: -60, w: 180 };
  map.frames.outer = { label: "A", box: [-30, -60, 17, 30], showWith: [] };
  // The lane starts at x = -24, and the frame text ends at x = -21.
  expect(checkHeadings(map, map)).toEqual([
    {
      heading: { kind: "lane", id: "client" },
      kind: "heading",
      other: { kind: "frame", id: "outer" },
      overlap: 3 / 10.5,
      measurement: "estimated",
      uncertainty: 0,
    },
  ]);
});

test("reports displayed dimensions independently of viewport origin", () => {
  const map = resolvedFixture();
  map.viewBox = [-400, 700, 300, 200];
  expect(check(map, map).text).toEqual({ width: 28.57, height: 19.05 });
});
