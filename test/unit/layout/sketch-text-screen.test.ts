import { expect, test, vi } from "vitest";
import { atWidth } from "@src/layout/width.js";
import { safeJointSketch } from "@src/layout/joint-safety.js";
import { inspectRoutes } from "@src/layout/inspect-routes.js";
import { routeDrawings } from "@src/layout/route-drawings.js";
import { safeSketch, sketchSafety } from "@src/layout/sketch-safety.js";
import type { Measurer } from "@src/layout/ports.js";
import type { LayoutResult } from "@src/layout/types.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

function contact(target: "line" | "box", tag: boolean, enlarged = false) {
  const { source, graph, original, resolve } = routingFixture([], false, 0);
  if (tag) source.nodes.c.tag = "Wide";
  else source.scenarios[0].nodeLabels = { c: "Wide" };
  const host: Measurer = {
    name: "ink",
    measure(text, style) {
      const wide = text === "Wide" && (!enlarged || style.fontSize > 14);
      return { width: wide ? 110 : 10, height: 10, ascent: 8 };
    },
  };
  const hit = structuredClone(original);
  // c ends at x=60 but the ink spans [10,120]. ab runs vertically at
  // x=80 from y=18 to 138. s can start at x=100 on c's row.
  if (target === "line") hit.nodes.c[1] = 68;
  else hit.nodes.s = [100, 300, 60, 36];
  const screen = (
    engine: LayoutResult,
    winner: LayoutResult,
    option: LayoutResult,
    widthEm?: number,
  ) => {
    const refinement = widthEm ? { measurer: host, widthEm } : undefined;
    // Like a converged width pass, build and judge with the active host.
    const active = atWidth(host, resolve(engine), widthEm);
    return [
      safeSketch(source, graph, engine, option, active, refinement, winner),
      safeJointSketch(
        source,
        resolve(engine),
        resolve(option),
        active,
        refinement,
        resolve(winner),
      ),
    ];
  };
  return { original, hit, screen, source, graph, host };
}

// Both the current winner and the engine can independently rule out
// a text contact, even with clear attachment rectangles.
test.each(["line", "box"] as const)(
  "screens sketch text against another %s",
  (target) => {
    for (const tag of [false, true]) {
      const { original, hit, screen } = contact(target, tag);
      expect(screen(original, hit, hit)).toEqual([false, false]);
      expect(screen(hit, original, hit)).toEqual([false, false]);
      expect(screen(hit, hit, hit)).toEqual([true, true]);
      expect(screen(hit, hit, original)).toEqual([true, true]);
    }
  },
);

test.each(["line", "box"] as const)(
  "uses the active text scale for a %s contact",
  (target) => {
    const { original, hit, screen } = contact(target, false, true);
    expect(screen(original, original, hit)).toEqual([true, true]);
    expect(screen(original, original, hit, 20)).toEqual([false, false]);
  },
);

// The ink ends at x=120. Compare the change of this same pair across
// references on both sides of the screen's 0.1 em allowance.
test("a deeper contact must pass the original reference even after a small move", () => {
  const { hit, screen } = contact("box", false);
  const middle = structuredClone(hit);
  middle.nodes.s[0] -= 1;
  const deeper = structuredClone(middle);
  deeper.nodes.s[0] -= 1;
  expect(screen(hit, hit, middle)).toEqual([true, true]);
  expect(screen(middle, middle, deeper)).toEqual([true, true]);
  expect(screen(hit, middle, deeper)).toEqual([false, false]);
});

// The sketch stage and route inspector share the same cached drawings.
// Only the sketch stage models overflow. Refinement moves annotations alone.
test("reuses the fixed variants without changing route inspection", () => {
  const { source, graph, original, hit, host } = contact("line", false);
  const measure = vi.fn(host.measure);
  const routes = routeDrawings(
    source,
    graph,
    original,
    { ...host, measure },
    {
      measurer: host,
      widthEm: 1000,
    },
  );
  const safe = sketchSafety(routes);
  expect(safe(original, original)).toBe(true);
  expect(safe(original, hit)).toBe(false);
  expect(safe(original, hit)).toBe(false);
  expect(inspectRoutes(routes, original)(hit)).toEqual([]);
  expect(measure.mock.calls.filter(([text]) => text === "Wide")).toHaveLength(
    2,
  );
});
