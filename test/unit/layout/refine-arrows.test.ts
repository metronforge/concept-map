import { expect, test } from "vitest";
import fc from "fast-check";
import { check, refine } from "../../../src/layout/index.js";
import { ResolvedMapSchema } from "../../../src/schema.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const ink = {
  name: "paint",
  measure: () => ({ width: 20, height: 10, ascent: 8, padding: 2 }),
};

function drawing() {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = [10, 70, 40, 60];
  map.nodes.b.box = [150, 70, 40, 60];
  map.callouts = {};
  map.scenarios[0].repeatBadges = [];
  map.edges.ab.path = "M50 100H150";
  map.edges.ab.badge = [100, 100];
  return map;
}

test("the callout row takes six units of an 18-unit gap", () => {
  const map = drawing();
  map.nodes.a.box = [10, 70, 26, 60];
  map.nodes.b.box[0] = 54;
  map.callouts = { 1: ["a"], 2: ["a"] };
  map.edges.ab.path = "M36 100H54";
  map.edges.ab.badge = [45, 100];
  expect(refine(map, ink).edges.ab.badge).toEqual([45, 100]);
});

test("without room for the margin it uses the nearest clear point", () => {
  const map = drawing();
  map.nodes.b.box[0] = 68;
  map.edges.ab.path = "M50 100H68";
  map.edges.ab.badge = [55, 100];
  expect(refine(map, ink).edges.ab.badge).toEqual([58, 100]);
});

test("the label halo moves the number just far enough along its arrow", () => {
  const map = drawing();
  map.edges.ab.label = { text: "go", at: [109, 95] };
  const result = refine(map, ink);
  const [x, y] = result.edges.ab.badge!;
  // Painted corner (107,99), radius 8 plus 3 search margin.
  expect(x).toBeCloseTo(107 - Math.sqrt(11 ** 2 - 1), 10);
  expect(y).toBe(100);
  expect(refine(result, ink)).toEqual(result);
});

test("an impossible number stays put and remains in the report", () => {
  const map = drawing();
  map.nodes.b.box[0] = 62;
  map.edges.ab.path = "M50 100H62";
  map.edges.ab.badge = [56, 100];
  const result = refine(map, ink);
  expect(result.edges.ab.badge).toEqual([56, 100]);
  expect(
    check(map, result).steps.boxes.filter((c) => c.band === "defect"),
  ).toHaveLength(2);
});

test("a blocked off-route number follows a bend, a clear one stays put", () => {
  const map = drawing();
  map.edges.ab.path = "M50 100h5v50H170V130";
  map.edges.ab.badge = [48, 110];
  const [x, y] = refine(map, ink).edges.ab.badge!;
  expect(x).toBe(55);
  expect(y).toBeCloseTo(130 + Math.sqrt(11 ** 2 - 5 ** 2), 10);
  map.edges.ab.badge = [100, 100];
  expect(refine(map, ink).edges.ab.badge).toEqual([100, 100]);
});

test("a moved number stays on a curved arrow", () => {
  const map = drawing();
  map.edges.ab.path = "M50 100a50 50 0 0 1 100 0";
  map.edges.ab.badge = [50, 100];
  const [x, y] = refine(map, ink).edges.ab.badge!;
  expect(Math.hypot(x - 100, y - 100)).toBeCloseTo(50, 2);
  expect(Math.hypot(x - 50, y - 70)).toBeCloseTo(11, 9);
  expect(y).toBeLessThan(70);
});

test("a repeat slides away from the first number in whole-map mode", () => {
  const map = drawing();
  const scenario = map.scenarios[0];
  scenario.steps.push({ ...scenario.steps[1], id: "again" });
  scenario.repeatBadges = [{ edge: "ab", step: "again", at: [102, 100] }];
  const result = refine(map, ink);
  expect(result.edges.ab.badge).toEqual([100, 100]);
  expect(result.scenarios[0].repeatBadges![0].at).toEqual([
    expect.closeTo(119.6, 10),
    100,
  ]);
  expect(check(map, result).steps.steps).toEqual([]);
});

test.each([true, false])(
  "numbers at the same spot, visible together: %s",
  (together) => {
    const map = drawing();
    map.edges.ba = {
      from: "b",
      to: "a",
      path: "M150 100H50",
      badge: [102, 100],
    };
    if (together) map.scenarios[0].steps[1].edges.push("ba");
    else {
      const other = structuredClone(map.scenarios[0]);
      other.id = "other";
      other.steps[1].edges = ["ba"];
      map.scenarios.push(other);
    }
    const result = refine(map, ink);
    expect(result.edges.ba.badge).toEqual([
      together ? expect.closeTo(119.6, 10) : 102,
      100,
    ]);
    expect(refine(result, ink)).toEqual(result);
  },
);

test("a tight pair stays settled when the second number loses fixed status", () => {
  const map = drawing();
  map.nodes.b.box[0] = 102;
  map.edges.ab.path = "M50 100H102";
  map.edges.ab.badge = [101, 100];
  map.edges.ab.label = { text: "go", at: [93, 91] };
  map.edges.ba = { from: "b", to: "a", path: "M102 100H50", badge: [80, 100] };
  map.scenarios[0].steps[1].edges.push("ba");
  const result = refine(map, ink);
  expect(result.edges.ab.badge).toEqual([expect.closeTo(63.4, 10), 100]);
  expect(result.edges.ba.badge).toEqual([80, 100]);
  expect(refine(result, ink)).toEqual(result);
});

test("a moved label clears the box instead of leaving 1/64 unit", () => {
  const map = drawing();
  delete map.edges.ab.badge;
  map.edges.ab.label = { text: "go", at: [134, 93] };
  const result = refine(map, ink);
  expect(result.edges.ab.label!.at).not.toEqual([134, 93]);
  expect(check(map, result, { measureLabel: ink }).labels.boxes).toEqual([]);
});

test("a moved caption releases the only place for the number", () => {
  const map = drawing();
  map.nodes.b.box[0] = 66;
  map.edges.ab.path = "M50 100H66";
  map.edges.ab.badge = [50, 100];
  map.edges.ab.label = { text: "go", at: [50, 95] };
  const once = refine(map, ink);
  expect(once.edges.ab.badge).toEqual([58, 100]);
  expect(refine(once, ink)).toEqual(once);
});

test("random straight routes keep their numbers and settle in one refinement", () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 51, max: 150 }),
      fc.integer({ min: 0, max: 100 }),
      fc.integer({ min: 50, max: 150 }),
      (right, percent, x) => {
        const map = drawing();
        map.nodes.b.box[0] = right;
        map.edges.ab.path = `M50 100H${right}`;
        map.edges.ab.badge = [50 + ((right - 50) * percent) / 100, 100];
        map.edges.ab.label = { text: "go", at: [x, 95] };
        const once = refine(map, ink);
        const [px, py] = once.edges.ab.badge!;
        expect(
          Math.hypot(Math.max(50 - px, 0, px - right), py - 100),
        ).toBeLessThanOrEqual(2);
        expect(refine(once, ink)).toEqual(once);
      },
    ),
  );
});
