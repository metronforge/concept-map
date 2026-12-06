import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema";
import { refine } from "../../../src/layout/index";
import { placeBadge } from "../../../src/layout/stages/badge-placement";
import fixture from "../../fixtures/map.json" with { type: "json" };

// A zero-based clamp leaves negative drawings trapped or moves text off screen.
test.each([
  [-800, -300],
  [800, 300],
  [-800, 300],
  [800, -300],
])("refines a boundary label at viewport origin (%i, %i)", (dx, dy) => {
  const map = ResolvedMapSchema.parse(fixture);
  map.viewBox = [dx, dy, 657, 120];
  map.nodes.a.box = [dx, dy, 77, 120];
  map.nodes.b.box = [dx + 77, dy + 32, 580, 88];
  map.nodes.c = { ...map.nodes.b, box: [dx + 247, dy, 410, 32] };
  map.edges.ab.path = `M${dx + 77} ${dy + 60} H${dx + 657}`;
  delete map.edges.ab.badge;
  map.scenarios[0].repeatBadges = [];
  map.edges.ab.label = { text: "out of milk", at: [dx + 395, dy + 75] };
  const size = { width: 157, height: 28, ascent: 22, padding: 2 };
  map.measurement = { name: "measured", labels: { ab: size } };
  const before = structuredClone(map);
  const result = refine(map, { name: "measured", measure: () => size });
  const [x, y] = result.edges.ab.label!.at;
  // The only clear slot is between x=77 and 247 and above y=32.
  expect(x - dx).toBeGreaterThan(77);
  expect(x - dx + 157).toBeLessThan(247);
  expect(y - dy - 22).toBeGreaterThanOrEqual(2);
  expect(y - dy - 22 + 28).toBeLessThan(32);
  expect(result.viewBox).toEqual([dx, dy, 657, 120]);
  expect(result.nodes).toEqual(before.nodes);
  expect(result.edges.ab.path).toBe(before.edges.ab.path);
  expect(map).toEqual(before);
});

test.each([
  [-300, -200],
  [300, 200],
  [-300, 200],
  [300, -200],
])(
  "keeps a moved badge within all four translated edges (%i, %i)",
  (dx, dy) => {
    const [x, y] = placeBadge(
      [dx + 100, dy + 40],
      [[dx + 60, dy + 25, 90, 25]],
      [dx, dy, 200, 100],
    );
    expect([x, y]).not.toEqual([dx + 100, dy + 40]);
    expect(x - dx).toBeGreaterThanOrEqual(8);
    expect(x - dx).toBeLessThanOrEqual(192);
    expect(y - dy).toBeGreaterThanOrEqual(8);
    expect(y - dy).toBeLessThanOrEqual(92);
    expect(
      Math.hypot(
        Math.max(dx + 60 - x, 0, x - dx - 150),
        Math.max(dy + 25 - y, 0, y - dy - 50),
      ),
    ).toBeGreaterThanOrEqual(11);
  },
);
