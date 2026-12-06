import { expect, it } from "vitest";
import { check } from "../../../src/layout/index";
import type { LabelSize } from "../../../src/layout/types";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Each pair changes only one ink boundary. Dropping any side of containment,
// or treating a heading touching its background as clipped, breaks a pair.
const boundaries: {
  owner: "lane" | "frame";
  side: string;
  touching: Partial<LabelSize>;
  outside: Partial<LabelSize>;
}[] = [
  {
    owner: "lane",
    side: "left",
    touching: { left: -16 },
    outside: { left: -18 },
  },
  {
    owner: "lane",
    side: "right",
    touching: { width: 84 },
    outside: { width: 86 },
  },
  {
    owner: "lane",
    side: "top",
    touching: { ascent: 16 },
    outside: { ascent: 18 },
  },
  {
    owner: "lane",
    side: "bottom",
    touching: { height: 94 },
    outside: { height: 96 },
  },
  {
    owner: "frame",
    side: "left",
    touching: { width: 92 },
    outside: { width: 94 },
  },
  {
    owner: "frame",
    side: "right",
    touching: { left: 8 },
    outside: { left: 10 },
  },
  {
    owner: "frame",
    side: "top",
    touching: { ascent: 16 },
    outside: { ascent: 18 },
  },
  {
    owner: "frame",
    side: "bottom",
    touching: { height: 94 },
    outside: { height: 96 },
  },
];

it.each(boundaries)(
  "reports $owner clipping only outside its $side boundary",
  ({ owner, touching, outside }) => {
    const map = ResolvedMapSchema.parse(fixture);
    if (owner === "lane") {
      map.frames = {};
      Object.assign(map.lanes.client, { x: 0, y: 0, w: 100, h: 100 });
    } else {
      map.lanes = {};
      delete map.nodes.a.lane;
      delete map.nodes.b.lane;
      map.frames.outer.box = [0, 0, 100, 100];
    }
    // Lane ink starts at (16, 6); end-anchored frame ink at (72, 6).
    // Both have width 20 and height 12 before the single-side changes.
    const report = (metrics: Partial<LabelSize>) =>
      check(map, map, {
        measureLabel: () => ({ width: 20, height: 12, ascent: 10, ...metrics }),
      });
    const exact = report(touching);
    const clipped = report(outside);
    const id = owner === "lane" ? "lane:client" : "frame:outer";
    expect(exact.headings.clipping).toEqual([]);
    expect(clipped.headings.clipping).toEqual([
      { a: `heading:${id}`, b: id, gap: -0.19, band: "defect" },
    ]);
    expect(clipped.hard).toBe(exact.hard);
  },
);

// Either allowance alone leaves a verified overlap. Together they make
// the interval straddle the tolerance. Taking max instead of sum is wrong.
it.each([
  { headingError: 0, arrowError: 0, band: "defect", allowance: undefined },
  { headingError: 0.6, arrowError: 0, band: "defect", allowance: 0.057 },
  { headingError: 0, arrowError: 0.6, band: "defect", allowance: 0.057 },
  { headingError: 0.6, arrowError: 0.6, band: "tight", allowance: 0.114 },
])(
  "sums heading $headingError and arrow $arrowError uncertainty",
  ({ headingError, arrowError, band, allowance }) => {
    const map = ResolvedMapSchema.parse(fixture);
    map.frames = {};
    map.edges.ab.label = { text: "arrow", at: [54, 16] };
    const { headings } = check(map, map, {
      measureLabel: (text) => ({
        width: 40,
        height: 12,
        ascent: 10,
        uncertainty: text === "arrow" ? arrowError : headingError,
      }),
    });
    // Ink rectangles [16,6,40,12] and [54,6,40,12] overlap by 2;
    // default tolerance is 1.05. No report geometry computes this oracle.
    expect(headings.labels).toEqual([
      {
        a: "heading:lane:client",
        b: "label:ab",
        gap: -0.19,
        band,
        ...(allowance === undefined ? {} : { uncertainty: allowance }),
      },
    ]);
  },
);
