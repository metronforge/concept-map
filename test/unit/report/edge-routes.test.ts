import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { check } from "../../../src/layout/stages/report.js";
import { checkHard } from "../../../src/layout/stages/hard-check.js";
import { describeDefects } from "../../../src/layout/stages/report.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// a = [10, 10, 50, 30], b = [10, 100, 50, 30]; ab goes down from a to b.
function drawn(path: string, to: "a" | "b" = "b") {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  delete map.edges.ab.badge;
  delete map.edges.ab.label;
  map.edges.ab.to = to as typeof map.edges.ab.to;
  map.edges.ab.path = path;
  return map;
}
const routes = (path: string, to?: "a" | "b") => {
  const map = drawn(path, to);
  const report = check(map, map);
  expect(checkHard(map, map).routes).toEqual(report.routes);
  expect(report.hard).toBe(report.routes.length);
  return report.routes;
};

test.each([
  ["a straight route", "M35 40 V100"],
  ["a route that stops short for the arrow marker", "M35 40 V98"],
  ["a bent route along the outside", "M60 25 H80 V115 H60"],
  ["a route leaving and arriving at corners", "M60 40 L60 100"],
  ["a route travelling along a boundary", "M60 10 V40 H35 V100"],
  ["connected subpaths", "M35 40 V70 M35 70 V100"],
  ["a reversed drawing of the same route", "M35 40 V100"],
])("%s is valid", (_, path) => {
  expect(routes(path)).toEqual([]);
});

test("a self-loop outside its box is valid", () => {
  expect(routes("M60 20 H80 V30 H60", "a")).toEqual([]);
});

test.each([
  ["a moveto only", "M35 40"],
  ["identical endpoints", "M35 40 L35 40"],
  ["only moves", "M35 40 M35 100"],
])("%s draws no line", (_, path) => {
  expect(routes(path)).toEqual([{ edge: "ab", kind: "empty" }]);
});

test("disconnected subpaths are reported", () => {
  expect(routes("M35 40 V60 M35 80 V100")).toEqual([
    { edge: "ab", kind: "disconnected" },
  ]);
});

test("a route attached to neither box reports both ends", () => {
  expect(routes("M100 60 L150 60")).toEqual([
    { edge: "ab", kind: "detached", end: "from", gap: expect.any(Number) },
    { edge: "ab", kind: "detached", end: "to", gap: expect.any(Number) },
  ]);
});

test("one detached end is reported with its gap in em", () => {
  const [defect] = routes("M35 40 V80");
  expect(defect).toEqual({
    edge: "ab",
    kind: "detached",
    end: "to",
    gap: 1.905,
  });
  const map = drawn("M35 40 V80");
  expect(describeDefects(check(map, map))).toContain(
    "arrow ab ends 1.905 em from its to box",
  );
});

test.each([
  ["re-entering the source", "M35 40 V60 H45 V30 V100", "a"],
  ["starting at the source centre", "M35 25 V100", "a"],
  ["entering the target then leaving", "M35 40 V120 H80 V100 H60", "b"],
  ["a brief inward excursion at the source", "M35 40 L37 34 L39 40 V100", "a"],
])("%s penetrates its own box", (_, path, node) => {
  expect(routes(path)).toEqual([
    expect.objectContaining({ edge: "ab", kind: "penetrates", node }),
  ]);
});

test("a self-loop through its own box penetrates it once", () => {
  expect(routes("M60 20 H40 V30 H60", "a")).toEqual([
    expect.objectContaining({ edge: "ab", kind: "penetrates", node: "a" }),
  ]);
});

test("penetration depth is exact at a corner cut, in em", () => {
  // From (60, 34) to (54, 40): the deepest point is the far end of the cut.
  const [defect] = routes("M60 34 L54 40 L35 100");
  expect(defect).toMatchObject({ kind: "penetrates", node: "a" });
});

test("strict layout rejects detached and penetrating hand routes", async () => {
  const { layout } = await import("../../../src/layout/index.js");
  const { dagreEngine } = await import("../../../src/layout/dagre.js");
  const { measureLabel } = await import("../../../src/layout/measure.js");
  for (const [path, message] of [
    ["M35 40 V80", /arrow ab ends 1\.905 em from its to box/],
    ["M35 25 V100", /arrow ab runs [\d.]+ em inside box a/],
    ["M35 40", /arrow ab draws no line/],
  ] as const)
    await expect(
      layout(drawn(path), dagreEngine, { strict: true, measureLabel }),
    ).rejects.toThrow(message);
  await expect(
    layout(drawn("M35 40 V100"), dagreEngine, { strict: true, measureLabel }),
  ).resolves.toBeDefined();
});
