import fc from "fast-check";
import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { occupiedExtents } from "../../../src/layout/occupied-extent.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing partitions in #264: a badge's overhang depends on displayed text size;
// only the first current node of a node-only step, and the first callout node,
// carry attached circles. Repeated visits reuse the current renderer's anchor.
test("bounds reachable attached circles with an independent point oracle", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: -500, max: 500 }),
      fc.integer({ min: -500, max: 500 }),
      fc.integer({ min: 1, max: 100 }),
      fc.integer({ min: 1, max: 100 }),
      fc.constantFrom(5.25, 10.5, 21, 42),
      fc.boolean(),
      fc.boolean(),
      (x, y, w, h, size, numbered, callout) => {
        const map = ResolvedMapSchema.parse(fixture);
        map.nodes.a.box = [x, y, w, h];
        map.callouts = callout ? { "1": ["a", "b"], "2": [] } : {};
        map.scenarios[0].display.nodeBadges = numbered;
        map.scenarios[0].steps[0].current = ["a", "b"];
        const before = structuredClone(map);
        const points = [
          [x, y],
          [x + w, y + h],
        ];
        // Radius 8 at 10.5, scaled with displayed text like step numbers; the
        // callout sits 4 in from the corner, a step number 2 in.
        const scale = size / 10.5;
        if (callout)
          points.push(
            [x - 4 * scale, y - 4 * scale],
            [x + 12 * scale, y + 12 * scale],
          );
        if (numbered) {
          points.push(
            [x + w - 10 * scale, y - 6 * scale],
            [x + w + 6 * scale, y + 10 * scale],
          );
        }
        const left = Math.min(...points.map(([px]) => px));
        const top = Math.min(...points.map(([, py]) => py));
        const right = Math.max(...points.map(([px]) => px));
        const bottom = Math.max(...points.map(([, py]) => py));
        const extents = occupiedExtents(map, size);
        expect(extents.a.box).toEqual([left, top, right - left, bottom - top]);
        // Neither an edge step nor the second current/callout node gains space.
        expect(extents.b.box).toEqual(map.nodes.b.box);
        expect(map).toEqual(before);
      },
    ),
    { seed: 264, numRuns: 100 },
  );
});

test("unions visits across scenarios without attaching arrow repeat numbers", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.callouts = {};
  const numbered = structuredClone(map.scenarios[0]);
  numbered.id = "numbered" as typeof numbered.id;
  numbered.display.nodeBadges = true;
  const repeatVisit = structuredClone(numbered.steps[0]);
  repeatVisit.id = "again" as typeof repeatVisit.id;
  numbered.steps.push(repeatVisit);
  map.scenarios.push(numbered);
  expect(occupiedExtents(map, 10.5).a.box).toEqual([10, 4, 56, 36]);
  map.scenarios[1].display.nodeBadges = false;
  expect(occupiedExtents(map, 10.5).a.box).toEqual([10, 10, 50, 30]);
});

// Missing partition from the recorded occupied-text experiment: tiny hand boxes
// exclude overflowing ink. Injection must include it without loading font tables.
test("includes supplied text bounds in a tiny hand node's occupied extent", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = [10, 10, 5, 30];
  map.nodes.a.label = "WWWWW";
  map.nodes.a.mono = true;
  delete map.nodes.a.tag;
  map.callouts = {};
  for (const scenario of map.scenarios) scenario.display.nodeBadges = false;
  const before = structuredClone(map);
  const extent = occupiedExtents(map, 10.5, (node) =>
    node === "a"
      ? [
          {
            box: [20, 20, 37.5, 15],
            fontSize: 12.5,
            uncertainty: 0,
            measurement: "estimated",
          },
        ]
      : [],
  ).a;
  // Supplied text ends at 57.5; the node starts at 10, with width 5.
  expect(extent.box).toEqual([10, 10, 47.5, 30]);
  expect(extent.textMeasurement).toBe("estimated");
  expect(map).toEqual(before);
});

// Missing partition: absence of font measurements must preserve attachment
// geometry and say unmeasured, rather than claim an estimated fit.
test("keeps rectangle and attachments when node text is unmeasured", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = [10, 10, 5, 30];
  map.nodes.a.label = "WWWWW";
  map.callouts = { "1": ["a"] };
  for (const scenario of map.scenarios) scenario.display.nodeBadges = false;
  const extent = occupiedExtents(map, 10.5).a;
  expect(extent.box).toEqual([6, 6, 16, 34]);
  expect(extent.textMeasurement).toBe("unmeasured");
});

// Missing partition: all supplied variants contribute, on every side, and a
// mixture of estimated and measured bounds cannot be advertised as measured.
test.each(["measured", "estimated"] as const)(
  "unions %s text on all sides with attachments",
  (measurement) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.callouts = { "1": ["a"] };
    for (const scenario of map.scenarios) scenario.display.nodeBadges = false;
    const extent = occupiedExtents(map, 10.5, (node) =>
      node === "a"
        ? [
            {
              box: [-20, 15, 40, 10],
              fontSize: 10,
              uncertainty: 0,
              measurement: "measured",
            },
            {
              box: [20, -30, 80, 100],
              fontSize: 10,
              uncertainty: 0,
              measurement,
            },
          ]
        : [],
    ).a;
    expect(extent.box).toEqual([-20, -30, 120, 100]);
    expect(extent.parts.map((part) => part.box)).toContainEqual([
      -20, 15, 40, 10,
    ]);
    expect(extent.parts.map((part) => part.box)).toContainEqual([
      20, -30, 80, 100,
    ]);
    expect(extent.textMeasurement).toBe(measurement);
  },
);
