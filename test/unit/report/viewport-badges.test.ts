import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { check } from "../../../src/layout/stages/report.js";
import { derive } from "../../../src/model/frame.js";
import { renderSvg } from "../../../src/render/svg.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const point = fc.tuple(
  fc.integer({ min: -12, max: 212 }),
  fc.integer({ min: -12, max: 212 }),
);
const scenario = fc.record({
  nodeBadges: fc.boolean(),
  visits: fc.array(
    fc.record({
      kind: fc.constantFrom("edge", "node", "empty", "two-nodes"),
      repeat: fc.boolean(),
      at: point,
    }),
    { minLength: 1, maxLength: 12 },
  ),
});

// Independent oracle: rendered circles have radius 8 at the default text size.
const outside = (x: number, y: number) =>
  Math.min(x, y) < 8 || Math.max(x, y) > 192;

test("checks generated badge counts and visits against circle bounds", () => {
  fc.assert(
    fc.property(
      fc.tuple(
        fc.integer({ min: -500, max: 500 }),
        fc.integer({ min: -500, max: 500 }),
      ),
      fc.tuple(
        fc.integer({ min: 1, max: 100 }),
        fc.integer({ min: 1, max: 100 }),
      ),
      point,
      point,
      fc.array(scenario, { minLength: 1, maxLength: 3 }),
      ([ox, oy], [w, h], [nx, ny], [ex, ey], scenarios) => {
        // The viewport check judges the stored number even when a repeat
        // number takes its place in every state. In the whole map the arrow's
        // own number is painted unless a repeat for its first pass replaces it.
        const ownInWholeMap = (visits: { kind: string; repeat: boolean }[]) => {
          const first = visits.find((v) => v.kind === "edge");
          return first !== undefined && !first.repeat;
        };
        const expected = outside(ex, ey) ? ["step:ab"] : [];
        const map = ResolvedMapSchema.parse({
          ...fixture,
          viewBox: [ox, oy, 200, 200],
          lanes: {},
          frames: {},
          callouts: {},
          concepts: [],
          conceptScenario: undefined,
          nodes: {
            a: { label: "A", layer: "client", box: [ox + nx, oy + ny, w, h] },
            b: { label: "B", layer: "server", box: [ox + 50, oy + 50, 10, 10] },
          },
          edges: {
            ab: {
              from: "a",
              to: "b",
              path: `M${ox} ${oy}h100`,
              badge: [ox + ex, oy + ey],
            },
          },
          scenarios: scenarios.map((s, i) => {
            // Visits to node a form a row leftwards from its top-right corner.
            let row = 0;
            return {
              id: `scenario-${i}`,
              label: "Visits",
              display: { nodeBadges: s.nodeBadges },
              steps: s.visits.map((v, j) => {
                const visit = v.kind === "node" || v.kind === "two-nodes";
                if (
                  s.nodeBadges &&
                  visit &&
                  outside(nx + w - 2 - row * 20, ny + 2)
                )
                  expected.push(`node-step:${i}:visit-${j}`);
                if (visit) row++;
                return {
                  id: `visit-${j}`,
                  title: "Visit",
                  text: "",
                  show: ["a", "b"],
                  current:
                    v.kind === "empty"
                      ? []
                      : v.kind === "two-nodes"
                        ? ["a", "b"]
                        : ["a"],
                  edges: v.kind === "edge" ? ["ab"] : [],
                };
              }),
              repeatBadges: s.visits.flatMap((v, j) => {
                if (v.kind !== "edge" || !v.repeat) return [];
                if (outside(...v.at)) expected.push(`repeat:${i}:visit-${j}`);
                return [
                  {
                    edge: "ab",
                    step: `visit-${j}`,
                    at: [ox + v.at[0], oy + v.at[1]],
                  },
                ];
              }),
            };
          }),
        });
        const report = check(map, map).viewport.filter(
          (id) => !id.startsWith("node:"),
        );
        expect(report.sort()).toEqual(expected.sort());
        // The display origin must not shift any number emitted by derive/SSR.
        for (let i = 0; i < map.scenarios.length; i++) {
          for (let j = 0; j < map.scenarios[i].steps.length; j++) {
            for (const mode of ["step", "all"] as const) {
              const frame = derive(map, { scenario: i, step: j, mode });
              if (mode === "all") {
                const visits = scenarios[i].visits;
                const expectedPoints = [
                  ...(ownInWholeMap(visits) ? [[ox + ex, oy + ey]] : []),
                  ...visits
                    .filter((v) => v.kind === "edge" && v.repeat)
                    .map((v) => [ox + v.at[0], oy + v.at[1]]),
                  ...visits
                    .filter(
                      (v) =>
                        scenarios[i].nodeBadges &&
                        (v.kind === "node" || v.kind === "two-nodes"),
                    )
                    .map((_, k) => [ox + nx + w - 2 - k * 20, oy + ny + 2]),
                ];
                expect(frame.badges.map((b) => [b.x, b.y])).toEqual(
                  expectedPoints,
                );
              }
              const svg = renderSvg(map, { frame });
              expect(svg).toContain(`viewBox="${ox} ${oy} 200 200"`);
              for (const b of frame.badges)
                expect(svg).toContain(`<circle cx="${b.x}" cy="${b.y}" r="8">`);
            }
          }
        }
      },
    ),
    { seed: 1907, numRuns: 100 },
  );
});

test.each([
  [7, 100, true],
  [8, 100, false],
  [100, 7, true],
  [100, 8, false],
  [193, 100, true],
  [192, 100, false],
  [100, 193, true],
  [100, 192, false],
] as const)("judges badge boundary (%i, %i) independently", (x, y, clipped) => {
  const map = ResolvedMapSchema.parse(fixture);
  map.viewBox = [-300, -400, 200, 200];
  map.edges.ab.badge = [x - 300, y - 400];
  map.scenarios[0].repeatBadges![0].at = [x - 300, y - 400];
  const ids = check(map, map).viewport;
  expect(ids.includes("step:ab")).toBe(clipped);
  expect(ids.includes("repeat:0:end")).toBe(clipped);
});
