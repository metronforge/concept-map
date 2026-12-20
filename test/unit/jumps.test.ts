import { expect, test } from "vitest";
import { jumpPaths } from "../../src/render/jumps.js";
import { ResolvedMapSchema } from "../../src/schema.js";

const horizontal = "M0 10 H30";
const vertical = "M10 0 V30";
const across = "M0 10 H6 A4 4 0 0 1 14 10 H30";
const down = "M10 0 V6 A4 4 0 0 1 10 14 V30";
const edge = (path: string) => ({ from: "a", to: "b", path });

function drawing(h = horizontal, v = vertical) {
  const step = { id: "see", title: "See", text: "", show: ["a", "b"] };
  return ResolvedMapSchema.parse({
    format: 3,
    id: "crossing",
    title: "Crossing",
    viewBox: [60, 60],
    layers: { main: { label: "Main" } },
    nodes: {
      a: { layer: "main", label: "A", box: [32, 32, 8, 8] },
      b: { layer: "main", label: "B", box: [48, 48, 8, 8] },
    },
    edges: { h: edge(h), v: edge(v) },
    scenarios: [
      {
        id: "first",
        label: "First",
        steps: [{ ...step, edges: ["h", "v"] }],
      },
    ],
  });
}

test("only the horizontal path jumps at a plain crossing", () => {
  const map = drawing();
  const before = structuredClone(map);
  expect(jumpPaths(map)).toEqual({ h: across });
  expect(map).toEqual(before);
});

test("the horizontal path still jumps when listed second", () => {
  const map = drawing();
  map.edges = { v: map.edges.v, h: map.edges.h };
  expect(jumpPaths(map)).toEqual({ h: across });
});

test("a leftward jump reverses the sweep and its endpoints", () => {
  expect(jumpPaths(drawing("M20 10 H-10"))).toEqual({
    h: "M20 10 H14 A4 4 0 0 0 6 10 H-10",
  });
});

test.each(["M0 10 H13 V30", "M7 10 H30"])(
  "a vertical jump takes over within four units of either end of %s",
  (h) => expect(jumpPaths(drawing(h))).toEqual({ v: down }),
);

test("an upward fallback reverses the sweep and its endpoints", () => {
  expect(jumpPaths(drawing("M0 10 H13 V30", "M10 20 V-10"))).toEqual({
    v: "M10 20 V14 A4 4 0 0 0 10 6 V-10",
  });
});

test("a crossing exactly four units from both ends has room", () => {
  expect(jumpPaths(drawing("M6 10 H14 V30"))).toEqual({
    h: "M6 10 H6 A4 4 0 0 1 14 10 H14 V30",
  });
});

test("an arc keeps twelve units from either arrow's arrowhead", () => {
  expect(jumpPaths(drawing("M0 10 H22"))).toEqual({
    h: "M0 10 H6 A4 4 0 0 1 14 10 H22",
  });
  // The arrowhead of h would sit under the arc, on either arrow.
  expect(jumpPaths(drawing("M0 10 H21"))).toEqual({});
  expect(jumpPaths(drawing(horizontal, "M10 0 V21"))).toEqual({});
});

test("neither path jumps if both run out of room", () => {
  expect(jumpPaths(drawing("M0 10 H13", "M10 7 V30"))).toEqual({});
});

test("a second crossing too close to the first jumps vertically", () => {
  const map = drawing();
  map.edges.next = edge("M15 0 V30");
  expect(jumpPaths(map)).toEqual({
    h: across,
    next: "M15 0 V6 A4 4 0 0 1 15 14 V30",
  });
});

test("a vertical fallback also needs eight units between jumps", () => {
  const map = drawing("M7 10 H30");
  map.edges.next = edge("M7 15 H30");
  expect(jumpPaths(map)).toEqual({ v: down });
});

test("jumps eight units apart follow path direction, even in reverse", () => {
  const map = drawing("M30 10 H-10");
  map.edges.next = edge("M18 0 V30");
  expect(jumpPaths(map)).toEqual({
    h: "M30 10 H22 A4 4 0 0 0 14 10 H14 A4 4 0 0 0 6 10 H-10",
  });
});

test.each(["M0 10 L30 10", "M0,10 30,10"])(
  "horizontal lineto %s crosses a vertical lineto",
  (path) => {
    expect(jumpPaths(drawing(path, "M10 0 L10 30"))).toEqual({
      h: "M0 10 H6 A4 4 0 0 1 14 10 L30 10",
    });
  },
);

test("a vertical lineto can carry the fallback jump", () => {
  expect(jumpPaths(drawing("M0 10 H13 V30", "M10 0 L10 30"))).toEqual({
    v: "M10 0 V6 A4 4 0 0 1 10 14 L10 30",
  });
});

test("a relative curve and a close both set the next stretch's start", () => {
  const map = drawing("M0 10 q4 2 20 5 H0 Z H30");
  expect(jumpPaths(map)).toEqual({
    h: "M0 10 q4 2 20 5 H14 A4 4 0 0 0 6 15 H0 Z H6 A4 4 0 0 1 14 10 H30",
  });
});

test.each([
  ["touch at a horizontal endpoint", "M0 10 H10", vertical],
  ["touch at a vertical endpoint", horizontal, "M10 10 V30"],
  ["touch at a bend", "M0 10 H10 V30", vertical],
  ["collinear overlap", horizontal, "M5 10 H25"],
  ["diagonal", "M0 0 L20 20", vertical],
  ["curve", "M0 10 Q10 8 20 10", vertical],
  ["arc", "M0 10 A20 20 0 0 1 20 10", vertical],
  ["relative horizontal", "M0 10 h20", vertical],
  ["relative vertical", horizontal, "M10 0 v20"],
  ["relative lineto", "M0 10 l20 0", vertical],
])("no jump for a %s", (_, h, v) => {
  expect(jumpPaths(drawing(h, v))).toEqual({});
});

test("a path never jumps over itself", () => {
  const map = drawing("M0 10 H30 V0 H10 V30", "M40 0 V30");
  expect(jumpPaths(map)).toEqual({});
});

test("a solid horizontal path jumps over a dashed vertical", () => {
  const map = drawing();
  map.edges.v.dashed = true;
  expect(jumpPaths(map)).toEqual({ h: across });
});

test("a solid vertical path jumps over a dashed horizontal", () => {
  const map = drawing();
  map.edges.h.dashed = true;
  expect(jumpPaths(map)).toEqual({ v: down });
});

test("two dashed paths never jump", () => {
  const map = drawing();
  map.edges.h.dashed = map.edges.v.dashed = true;
  expect(jumpPaths(map)).toEqual({});
});

test("a node box blocks the crossing", () => {
  const map = drawing();
  map.nodes.a.box = [8, 8, 4, 4];
  expect(jumpPaths(map)).toEqual({});
});

test("a frame box blocks the crossing", () => {
  const map = drawing();
  map.frames.group = { label: "Group", box: [8, 8, 4, 4], showWith: ["a"] };
  expect(jumpPaths(map)).toEqual({});
});

test("a label on another edge blocks a crossing twelve units away", () => {
  const map = drawing();
  map.edges.other = {
    ...edge("M0 22 H30"),
    label: { text: "Other", at: [10, 22] },
  };
  expect(jumpPaths(map)).toEqual({});
});

test("a badge on another edge blocks a nearby crossing", () => {
  const map = drawing();
  map.edges.other = { ...edge("M22 0 V30"), badge: [22, 10] };
  expect(jumpPaths(map)).toEqual({});
});

test("a repeat badge in another scenario blocks a nearby crossing", () => {
  const map = drawing();
  map.scenarios.push({
    ...map.scenarios[0],
    id: "next",
    repeatBadges: [{ edge: "v", step: "see", at: [18, 18] }],
  });
  expect(jumpPaths(map)).toEqual({});
});

test("a badge outside the twelve-unit radius leaves the crossing clear", () => {
  const map = drawing();
  map.edges.h.badge = [19, 19];
  expect(jumpPaths(map)).toEqual({ h: across });
});
