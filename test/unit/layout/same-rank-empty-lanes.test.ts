import { expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { check, layout } from "../../../src/layout/index.js";
import type { LayoutBox, LayoutEngine } from "../../../src/layout/types.js";

function source(direction: "down" | "right", last: [number, number]) {
  return {
    format: 3,
    id: "lanes",
    title: "Lanes",
    direction,
    layers: { common: { label: "Common" } },
    lanes: {
      early: { label: "First", layer: "common" },
      empty: { label: "Empty", layer: "common" },
      late: { label: "Last", layer: "common" },
    },
    nodes: {
      u: { label: "u", layer: "common", lane: "early" },
      v: { label: "v", layer: "common", lane: "late" },
    },
    layout: {
      hints: [
        { kind: "pin", node: "u", at: [30, 18], strength: "required" },
        { kind: "pin", node: "v", at: last, strength: "required" },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["u", "v"] }],
      },
    ],
  };
}

function paddedEngine(axis: 0 | 1, empty: number): LayoutEngine {
  const box = (at: number, size: number, width = 60, height = 36): LayoutBox =>
    axis === 0 ? [at, 0, size, height] : [0, at, width, size];
  const extent = axis === 0 ? 60 : 36;
  return {
    layout: async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }) => [
          id,
          box(
            id === "u" ? 0 : extent + empty,
            axis === 0 ? width : height,
            width,
            height,
          ),
        ]),
      ),
      edges: {},
      lanes: {
        early: box(0, extent),
        empty: box(extent, empty),
        late: box(extent + empty, extent),
      },
    }),
  };
}

for (const direction of ["down", "right"] as const) {
  test(`${direction}: a thin empty lane takes the gap the pinned members leave`, async () => {
    const axis = direction === "right" ? 0 : 1;
    // The source charges no room for the empty lane: it takes the two-unit
    // gap between the pinned members instead of the 32-unit policy extent.
    const last: [number, number] = axis === 0 ? [92, 18] : [30, 56];
    const result = await layout(source(direction, last), paddedEngine(axis, 1));
    expect(axis === 0 ? result.lanes.empty.w : result.lanes.empty.h).toBe(2);
  });

  test(`${direction}: an engine empty extent can yield to the source minimum`, async () => {
    const axis = direction === "right" ? 0 : 1;
    const points: [number, number] = axis === 0 ? [150, 18] : [30, 138];
    const map = source(direction, points);
    const fit = await layout(map, paddedEngine(axis, 32));
    const retry = await layout(map, paddedEngine(axis, 200));
    expect(retry.nodes).toEqual(fit.nodes);
    expect(axis === 0 ? retry.lanes.empty.w : retry.lanes.empty.h).toBe(32);

    const short: [number, number] =
      axis === 0 ? [122 - 1 / 64, 18] : [30, 86 - 1 / 64];
    const shortMap = source(direction, short);
    const valid = await layout(shortMap, paddedEngine(axis, 1), {
      strict: true,
    });
    const parsed = SourceMapSchema.parse(shortMap);
    expect(check(parsed, valid).hard).toBe(0);
    expect(valid.nodes.v.box[axis]).toBe(short[axis] - (axis === 0 ? 30 : 18));
    // Room for the empty lane yields to the pins whatever the engine padding.
    const padded = await layout(shortMap, paddedEngine(axis, 200), {
      strict: true,
    });
    expect(padded.nodes).toEqual(valid.nodes);
    expect(check(parsed, padded).hard).toBe(0);
  });
}

// ADR 0034: the source rows alone, in the placement state, explain the
// refusal; there is no separate proof replay to reject.
test("an original member overlap is a contradiction of the declared lanes", async () => {
  const overlapping = source("down", [30, 36]);
  const engine = paddedEngine(1, 32);
  await expect(layout(overlapping, engine)).rejects.toMatchObject({
    kind: "same-rank-contradiction",
    data: {
      conflicts: expect.arrayContaining(["lanes.early", "lanes.late"]),
    },
  });
});
