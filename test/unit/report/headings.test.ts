import { expect, it } from "vitest";
import { check } from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };
import type { LabelMeasurer } from "../../../src/layout/types";

const measureLabel = () => ({ width: 40, height: 12, ascent: 10 });

it("reports heading contacts separately and keeps background containment soft", () => {
  const map = ResolvedMapSchema.parse(fixture);
  const report = check(map, map, { measureLabel });
  expect(report.headings.boxes).toContainEqual({
    a: "heading:lane:client",
    b: "node:a",
    gap: -0.762,
    band: "defect",
  });
  expect(report.headings.clipping).toEqual([]);
  const without = structuredClone(map);
  without.lanes = {};
  without.frames = {};
  delete without.nodes.a.lane;
  delete without.nodes.b.lane;
  expect(report.hard).toBe(check(without, without, { measureLabel }).hard);
});

it("reports headings that overlap each other, arrow text, lines and badges", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.frames.outer.box = [0, 0, 60, 180];
  map.edges.ab.path = "M30 0 V30";
  map.edges.ab.label = { text: "arrow", at: [16, 16] };
  map.edges.ab.badge = [30, 12];
  map.scenarios[0].repeatBadges![0].at = [30, 12];
  const { headings } = check(map, map, { measureLabel });
  expect(headings.headings).toHaveLength(1);
  expect(headings.labels).toHaveLength(2);
  expect(headings.lines).toHaveLength(2);
  expect(headings.steps).toHaveLength(4);
  for (const c of [
    ...headings.headings,
    ...headings.labels,
    ...headings.lines,
    ...headings.steps,
  ])
    expect(c.band).toBe("defect");
});

it.each(["down", "right"] as const)(
  "checks long headings against their own box in %s maps",
  (direction) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.direction = direction;
    map.lanes.client.x = 10;
    map.lanes.client.w = 20;
    map.frames.outer.box = [0, 0, 20, 180];
    expect(check(map, map, { measureLabel }).headings.clipping).toEqual([
      {
        a: "heading:lane:client",
        b: "lane:client",
        gap: direction === "right" ? -2.857 : -2.476,
        band: "defect",
      },
      {
        a: "heading:frame:outer",
        b: "frame:outer",
        gap: -2.667,
        band: "defect",
      },
    ]);
  },
);

it("carries measurement uncertainty into the soft verdict", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = [16, 17, 40, 30];
  const at = (uncertainty: number) =>
    check(map, map, {
      measureLabel: () => ({ ...measureLabel(), uncertainty }),
    }).headings.boxes.find(
      (c) => c.a === "heading:lane:client" && c.b === "node:a",
    );
  expect(at(0)?.band).toBe("tight");
  map.nodes.a.box[1] = 16;
  expect(at(0)?.band).toBe("defect");
  expect(at(1)).toMatchObject({ band: "tight", uncertainty: 0.095 });
});

it("uses heading identity when equal text has different rendered widths", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.lanes.client.label = map.frames.outer.label = "same text";
  map.lanes.client.w = 60;
  const measureLabel: LabelMeasurer = (_text, style) => ({
    width: style.heading === "lane:client" ? 100 : 20,
    height: 12,
    ascent: 10,
  });
  const { headings } = check(map, map, { measureLabel });
  expect(headings.clipping).toEqual([
    { a: "heading:lane:client", b: "lane:client", gap: -4.762, band: "defect" },
  ]);
});

it("measures heading styles and baseline offsets independently of saved metadata", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.measurement = { name: "untrusted", labels: {} };
  const styles: { fontSize: number; mono: boolean; letterSpacing?: number }[] =
    [];
  const { headings } = check(map, map, {
    measureLabel: (_text, style) => {
      styles.push(style);
      return { width: 40, height: 12, ascent: 10, left: -20 };
    },
  });
  expect(styles).toEqual([
    { fontSize: 10.5, mono: true, letterSpacing: 0.63, heading: "lane:client" },
    { fontSize: 10, mono: true, letterSpacing: 0.6, heading: "frame:outer" },
  ]);
  expect(headings.clipping).toEqual([
    { a: "heading:lane:client", b: "lane:client", gap: -0.952, band: "defect" },
  ]);
});

it("keeps unmarked heading measurements estimated even with a named adapter", () => {
  const map = ResolvedMapSchema.parse(fixture);
  for (const adapter of [undefined, { name: "dom", measure: measureLabel }]) {
    const report = check(map, map, { measureLabel: adapter });
    expect(report.headings.measurements).toEqual([
      { id: "heading:lane:client", provenance: "estimated" },
      { id: "heading:frame:outer", provenance: "estimated" },
    ]);
  }
});

it("reports each heading's provenance without changing its contacts", () => {
  const map = ResolvedMapSchema.parse(fixture);
  const estimated = check(map, map, { measureLabel });
  const report = check(map, map, {
    measureLabel: (_text, style) => ({
      ...measureLabel(),
      provenance: style.heading === "lane:client" ? "measured" : "estimated",
    }),
  });
  expect(report.headings.measurements).toEqual([
    { id: "heading:lane:client", provenance: "measured" },
    { id: "heading:frame:outer", provenance: "estimated" },
  ]);
  expect({ ...report.headings, measurements: undefined }).toEqual({
    ...estimated.headings,
    measurements: undefined,
  });
  expect(report.hard).toBe(estimated.hard);
});
