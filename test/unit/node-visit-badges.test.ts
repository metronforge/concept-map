import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { reducedFlow } from "../../src/model/flow";
import { derive } from "../../src/model/frame";
import { renderSvg, renderBadges } from "../../src/render/svg";
import { nodeSteps } from "../../src/layout/stages/drawn";
import { resolvedFixture } from "./fixtures/map";

function visits(count: number) {
  const map = resolvedFixture();
  const scenario = map.scenarios[0];
  scenario.display.nodeBadges = true;
  scenario.repeatBadges = [];
  scenario.steps = Array.from({ length: count }, (_, i) => ({
    ...scenario.steps[0],
    id: `visit-${i}` as (typeof scenario.steps)[0]["id"],
    edges: [],
    current: ["a" as keyof typeof map.nodes],
  }));
  return map;
}

for (const count of [2, 3])
  for (const mode of ["step", "all"] as const)
    test(`${count} visits stay separate in ${mode} frames and SVG`, () => {
      const map = visits(count);
      const frame = derive(map, { scenario: 0, step: count - 1, mode });
      expect(frame.badges.map(({ x, y, n }) => [x, y, n])).toEqual(
        [
          [58, 12, 1],
          [38, 12, 2],
          [18, 12, 3],
        ].slice(0, count),
      );
      expect(frame.badges.map((b) => b.current)).toEqual(
        Array.from(
          { length: count },
          (_, i) => mode === "step" && i === count - 1,
        ),
      );
      const svg = renderSvg(map, { frame });
      for (const badge of frame.badges) {
        expect(svg).toContain(`<circle cx="${badge.x}" cy="${badge.y}" r="8">`);
        expect(renderBadges(frame.badges, true)).toContain(
          `<g class="badge${badge.current ? " cur" : ""}" data-go="${badge.n - 1}" role="button" tabindex="0"><circle cx="${badge.x}" cy="${badge.y}"`,
        );
      }
      expect(nodeSteps(map, 10.5).map((b) => b.at)).toEqual(
        frame.badges.map((b) => [b.x, b.y]),
      );
    });

property.prop([
  fc.integer({ min: 1, max: 12 }),
  fc.integer({ min: 1, max: 500 }),
  fc.constantFrom("step" as const, "all" as const),
  fc.nat(),
])(
  "visit circles never overlap, even when their row exceeds the box",
  (count, width, mode, seed) => {
    const map = visits(count);
    map.nodes.a.box[2] = width;
    const step = seed % count;
    const badges = derive(map, { scenario: 0, step, mode }).badges;
    expect(badges).toHaveLength(mode === "all" ? count : step + 1);
    badges.forEach((badge, i) => {
      expect(badge.n).toBe(i + 1);
      expect(badge.y).toBe(12);
      for (const other of badges.slice(i + 1))
        expect(
          Math.hypot(badge.x - other.x, badge.y - other.y),
        ).toBeGreaterThan(16);
    });
  },
);

test("each node and scenario starts its own row; excluded steps take no slot", () => {
  const map = visits(6);
  const steps = map.scenarios[0].steps;
  steps[1].current = ["b" as (typeof steps)[1]["current"][number]];
  steps[2].edges = ["ab" as (typeof steps)[2]["edges"][number]];
  steps[3].current = [];
  map.scenarios[0].display.edgeBadges = false;
  const badges = derive(map, { scenario: 0, step: 4, mode: "step" }).badges;
  expect(badges.map(({ x, y, n }) => [x, y, n])).toEqual([
    [58, 12, 1],
    [58, 102, 2],
    [38, 12, 5],
  ]);
  map.scenarios.push(structuredClone(map.scenarios[0]));
  expect(derive(map, { scenario: 1, step: 0, mode: "step" }).badges).toEqual([
    { x: 58, y: 12, n: 1, current: true },
  ]);
  map.scenarios[1].display.nodeBadges = false;
  expect(derive(map, { scenario: 1, step: 0, mode: "step" }).badges).toEqual(
    [],
  );
});

for (const count of [2, 3])
  test(`${count} reduced-motion visits preserve every badge in frames and SSR`, () => {
    const map = visits(count);
    const scenario = map.scenarios[0];
    scenario.flow = scenario.steps.map((step) => ({
      node: step.current[0],
      step: step.id,
      log: [],
    }));
    const result = reducedFlow(map, 0);
    expect(result).toMatchObject({
      visited: ["a"],
      trail: [],
      failed: [],
      lastStep: count - 1,
    });
    for (const mode of ["step", "all"] as const) {
      const frame = derive(map, { scenario: 0, step: result.lastStep, mode });
      expect(frame.badges.map((badge) => badge.n)).toEqual(
        Array.from({ length: count }, (_, i) => i + 1),
      );
      expect(new Set(frame.badges.map((badge) => badge.x)).size).toBe(count);
      expect(
        renderSvg(map, { frame }).match(/class="badge(?: cur)?"/g),
      ).toHaveLength(count);
    }
  });
