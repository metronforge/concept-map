import { expect, test, vi } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { check, layout } from "../../../src/layout/index.js";
import * as proof from "../../../src/layout/math/proof.js";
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
  test(`${direction}: preserve a successful thin engine lane without applying retry policy`, async () => {
    const axis = direction === "right" ? 0 : 1;
    // The established graph can draw this custom engine's one-unit lane
    // in a two-unit gap. It never enters the bounded 32-unit retry.
    const last: [number, number] = axis === 0 ? [92, 18] : [30, 56];
    const result = await layout(source(direction, last), paddedEngine(axis, 1));
    expect(axis === 0 ? result.lanes.empty.w : result.lanes.empty.h).toBe(1);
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
    await expect(
      layout(shortMap, paddedEngine(axis, 200)),
    ).rejects.toMatchObject({
      kind: "result-rejected",
      constraint: "lanes",
    });
  });
}

test("an original member overlap remains a contradiction only after independent replay", async () => {
  const overlapping = source("down", [30, 36]);
  const engine = paddedEngine(1, 32);
  const real = proof.verify;
  const replay = vi.spyOn(proof, "verify");
  try {
    await expect(layout(overlapping, engine)).rejects.toMatchObject({
      kind: "same-rank-contradiction",
      data: {
        conflicts: expect.arrayContaining(["lanes.early", "lanes.late"]),
      },
    });
    expect(
      replay.mock.calls.some(([expected]) => expected.proposition === "empty"),
    ).toBe(true);
    replay.mockImplementation((expected, witness, budget) =>
      expected.proposition === "empty"
        ? { kind: "rejected" }
        : real(expected, witness, budget),
    );
    await expect(layout(overlapping, engine)).rejects.toMatchObject({
      kind: "result-rejected",
      constraint: "lanes",
    });
  } finally {
    replay.mockRestore();
  }
});
