import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { check, layout } from "../../../src/layout/index.js";
import type { LayoutResult } from "../../../src/layout/types.js";

// A's first visit is two units left of its right edge. B's fourth is two
// units left of its left edge. With a 16-unit gap the two numbers touch.
function visits(hints: unknown[], nodeBadges = true) {
  return SourceMapSchema.parse({
    format: 3,
    id: "visits",
    title: "Repeated visits",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
    },
    edges: {},
    scenarios: [
      {
        id: "all",
        label: "All",
        display: { nodeBadges },
        steps: ["a", "b", "b", "b", "b"].map((node, i) => ({
          id: "visit" + i,
          title: "Visit",
          text: "",
          show: ["a", "b"],
          current: [node],
        })),
      },
    ],
    layout: { hints },
  });
}

const sameRank = { kind: "sameRank", nodes: ["a", "b"], strength: "required" };
const right = {
  kind: "relation",
  node: "b",
  side: "right",
  of: "a",
  strength: "required",
};

async function draw(source: ReturnType<typeof visits>, x = 76, y = 0) {
  const nodes: LayoutResult["nodes"] = { a: [0, 0, 60, 36], b: [x, y, 60, 36] };
  const result = await layout(
    source,
    {
      layout: async () => ({ nodes, edges: {}, lanes: {} }),
    },
    { intent: false },
  );
  expect(check(source, result).constraints.every((c) => c.holds)).toBe(true);
  const { a, b } = result.nodes;
  expect(a.box.slice(2)).toEqual([60, 36]);
  expect(b.box.slice(2)).toEqual([60, 36]);
  return {
    xGap: b.box[0] - a.box[0] - a.box[2],
    yGap: b.box[1] - a.box[1] - a.box[3],
  };
}

test("same-rank placement keeps two facing visit numbers apart only when shown", async () => {
  const hidden = await draw(visits([sameRank], false));
  const visible = await draw(visits([sameRank]));
  expect(hidden.xGap).toBe(16);
  expect(visible.xGap).toBeGreaterThan(16);
});

test("a minimum gap leaves the requested space between the numbers on different ranks", async () => {
  const placed = await draw(visits([{ ...right, gap: 32 }]), 76, 120);
  expect(placed.xGap - 16).toBeGreaterThanOrEqual(32);
});

test("a fixed box gap that overlaps only the number rows requires vertical separation", async () => {
  const placed = await draw(
    visits([{ ...right, gap: 14, exact: true }]),
    74,
    38,
  );
  expect(placed.xGap).toBe(14);
  // The top of B's visit row is six units above B.
  expect(placed.yGap).toBeGreaterThanOrEqual(6);
});

test("exact facing edges still refer to the attachment rectangles", async () => {
  const placed = await draw(
    visits([sameRank, { ...right, gap: 32, exact: true }]),
    92,
  );
  expect(placed.xGap).toBe(32);
});

test("a callout on the leading edge also consumes part of a minimum gap", async () => {
  const source = visits([{ ...right, gap: 32 }], false);
  source.callouts = { "1": ["b"] };
  const placed = await draw(source, 76, 120);
  // The eight-unit marker is centred four units inside the box.
  expect(placed.xGap).toBe(36);
});

test("a placement allowance yields to two required pins that satisfy the stated gap", async () => {
  const source = visits([
    { kind: "pin", node: "a", at: [30, 18], strength: "required" },
    { kind: "pin", node: "b", at: [122, 18], strength: "required" },
    { ...right, gap: 32 },
  ]);
  expect((await draw(source, 92)).xGap).toBe(32);
});
