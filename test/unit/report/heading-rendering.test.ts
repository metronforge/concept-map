import { expect, it } from "vitest";
import { check } from "../../../src/layout/index";
import { headingShapes } from "../../../src/layout/stages/headings";
import { derive } from "../../../src/model/frame";
import { renderSvg } from "../../../src/render/svg";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

function adjacentLanes(direction: "down" | "right", long: boolean) {
  const right = direction === "right";
  const label = long ? "A long department heading" : "Team";
  return ResolvedMapSchema.parse({
    ...fixture,
    direction,
    viewBox: [300, 240],
    lanes: {
      client: {
        label,
        layer: "client",
        x: 0,
        y: 0,
        w: right ? 100 : 204,
        h: 100,
      },
      server: {
        label,
        layer: "server",
        x: right ? 104 : 0,
        y: right ? 0 : 104,
        w: right ? 100 : 204,
        h: 100,
      },
    },
    frames: {
      outer: {
        label,
        box: [0, 0, 204, right ? 100 : 204],
        showWith: ["a", "b"],
      },
    },
    nodes: {
      a: { ...fixture.nodes.a, box: [10, 40, 50, 30] },
      b: {
        ...fixture.nodes.b,
        lane: "server",
        box: right ? [114, 40, 50, 30] : [10, 144, 50, 30],
      },
    },
    edges: {
      ab: {
        ...fixture.edges.ab,
        path: right ? "M60 55 H114" : "M35 70 V144",
        badge: right ? [87, 55] : [35, 107],
      },
    },
  });
}

it.each([
  { direction: "down" as const, long: false, pairs: [], clipped: [] },
  { direction: "right" as const, long: false, pairs: [], clipped: [] },
  {
    direction: "down" as const,
    long: true,
    pairs: [["heading:lane:client", "heading:frame:outer"]],
    clipped: [],
  },
  {
    direction: "right" as const,
    long: true,
    pairs: [
      ["heading:lane:client", "heading:lane:server"],
      ["heading:lane:client", "heading:frame:outer"],
      ["heading:lane:server", "heading:frame:outer"],
    ],
    clipped: ["client", "server"],
  },
])(
  "keeps $direction headings aligned with SSR across playback (long=$long)",
  ({ direction, long, pairs, clipped }) => {
    const map = adjacentLanes(direction, long);
    // Controlled metrics, not a browser-font claim: ink extends 10 above
    // and 2 below the baseline. The long case overflows a 100-unit lane.
    const width = long ? 150 : 20;
    const measureLabel = () => ({ width, height: 12, ascent: 10 });
    const right = direction === "right";
    const clientX = right ? 10 : 16;
    const serverX = right ? 114 : 16;
    const serverY = right ? 16 : 120;
    expect(headingShapes(map, 10.5, measureLabel).map((h) => h.box)).toEqual([
      [clientX, 6, width, 12],
      [serverX, serverY - 10, width, 12],
      [196 - width, 6, width, 12],
    ]);
    const report = check(map, map, { measureLabel });
    expect(report.headings.headings).toEqual(
      pairs.map(([a, b]) => ({ a, b, gap: -1.143, band: "defect" })),
    );
    expect(report.headings.clipping).toEqual(
      clipped.map((id) => ({
        a: `heading:lane:${id}`,
        b: `lane:${id}`,
        gap: -5.714,
        band: "defect",
      })),
    );
    expect(report.headings.boxes).toEqual([]);
    const short = adjacentLanes(direction, false);
    expect(report.hard).toBe(
      check(short, short, {
        measureLabel: () => ({ width: 20, height: 12, ascent: 10 }),
      }).hard,
    );

    for (const state of [
      { scenario: 0, step: 0, mode: "step" as const },
      { scenario: 0, step: 1, mode: "step" as const },
      { scenario: 0, step: 0, mode: "all" as const },
    ]) {
      const frame = derive(map, state);
      expect(frame.lanes.client.revealed).toBe(true);
      expect(frame.lanes.server.revealed).toBe(
        state.mode === "all" || state.step === 1,
      );
      expect(frame.frames.outer.revealed).toBe(true);
      const svg = renderSvg(map, { frame });
      expect(svg).toContain(
        `<text x="${clientX}" y="16">${map.lanes.client.label}</text>`,
      );
      expect(svg).toContain(
        `<text x="${serverX}" y="${serverY}">${map.lanes.server.label}</text>`,
      );
      expect(svg).toContain(
        `<text x="196" y="16" text-anchor="end">${map.frames.outer.label}</text>`,
      );
      expect(svg).toContain(
        `<g class="lane${frame.lanes.server.revealed ? "" : " ghost"}" data-lane="server"`,
      );
    }
  },
);
