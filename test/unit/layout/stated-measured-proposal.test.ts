import { expect, test, vi } from "vitest";
import { check, layout, measureLabel } from "../../../src/layout/index.js";
import * as proof from "../../../src/layout/math/proof.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

function source(gapOffset = 0) {
  const map = exactSource(true);
  const hint = map.layout!.hints[3]!;
  if (hint.kind !== "relation") throw new Error("Expected relation fixture");
  map.layout!.hints = [
    {
      kind: "pin",
      node: "a",
      at: [30, 18],
      strength: "required",
    },
    {
      kind: "pin",
      node: "m",
      at: [122 + gapOffset, 18],
      strength: "required",
    },
    { ...hint, exact: true, strength: "required" },
  ];
  return map;
}

const enlarged: LayoutEngine = {
  async layout({ nodes }) {
    return {
      nodes: Object.fromEntries(
        nodes.map((node, i) => {
          if (node.id === "a") node.width += 12;
          return [node.id, [i * 120, 0, node.width, node.height]];
        }),
      ),
      edges: {},
      lanes: {},
    };
  },
};

test("repair an enlarged proposal on verified measured attachments", async () => {
  const verify = vi.spyOn(proof, "verify");
  try {
    const drawing = await layout(source(), enlarged);
    expect(drawing.nodes.a.box).toEqual([0, 0, 60, 36]);
    expect(drawing.nodes.m.box[0] - drawing.nodes.a.box[0]).toBe(92);
    expect(
      verify.mock.calls.some(
        ([expected, submission]) =>
          expected.proposition === "nonempty" &&
          (submission as { rule?: string }).rule === "membership",
      ),
    ).toBe(true);
  } finally {
    verify.mockRestore();
  }
});

test("a real contradiction is replayed with measured rather than proposed extents", async () => {
  const verify = vi.spyOn(proof, "verify");
  try {
    await expect(layout(source(1), enlarged)).rejects.toMatchObject({
      kind: "stated-relations",
      data: {
        status: "contradiction",
        certificate: { sizes: { a: [3840, 2304] } },
      },
    });
    expect(
      verify.mock.calls.some(
        ([expected, submission]) =>
          expected.proposition === "empty" &&
          (submission as { rule?: string }).rule === "linear",
      ),
    ).toBe(true);
  } finally {
    verify.mockRestore();
  }
});

test("without qualified original geometry the enlarged proposal stays undecided", async () => {
  await expect(
    layout(source(), enlarged, {
      measureLabel: {
        get name() {
          return "font-table";
        },
        measure: measureLabel,
      },
    }),
  ).rejects.toMatchObject({
    kind: "stated-relations",
    data: { status: "undecided" },
  });
});

test("refused source membership cannot publish repaired geometry", async () => {
  const verify = vi
    .spyOn(proof, "verify")
    .mockReturnValue({ kind: "rejected" });
  try {
    await expect(layout(source(), enlarged)).rejects.toMatchObject({
      kind: "stated-relations",
      data: { status: "undecided" },
    });
    expect(verify).toHaveBeenCalled();
  } finally {
    verify.mockRestore();
  }
});

function compactLaneCase(overlap = false) {
  const map = source();
  map.lanes = {
    first: { label: "First", layer: "main" },
    gap: { label: "Gap", layer: "main" },
    last: { label: "Last", layer: "main" },
  };
  map.nodes.a!.lane = "first";
  map.nodes.m!.lane = "last";
  map.layout!.hints = [
    {
      kind: "pin",
      node: "a",
      at: [overlap ? 65 : 75, 38],
      strength: "required",
    },
    {
      kind: "pin",
      node: "m",
      at: [65, overlap ? 72 : 83],
      strength: "required",
    },
    {
      kind: "relation",
      side: "below",
      node: "m",
      of: "a",
      gap: 0,
      exact: false,
      strength: "required",
    },
  ];
  if (overlap)
    map.layout!.hints[2] = {
      kind: "align",
      nodes: ["a", "m"],
      same: "x",
      anchor: "start",
      strength: "required",
    };
  const engine: LayoutEngine = {
    async layout() {
      return {
        nodes: {
          a: [35, 20, 60, 36],
          m: [35, 65, 60, 36],
          z: [150, 150, 60, 36],
        },
        lanes: {
          first: [0, 0, 130, 56],
          gap: [0, 56, 130, 8],
          last: [0, 64, 130, 100],
        },
        edges: {},
      };
    },
  };
  return { map, engine };
}

test("a thin empty lane stays valid through a checked cross-axis pin move", async () => {
  const { map, engine } = compactLaneCase();
  // The original source is feasible at a=[45,20], m=[35,65]. The
  // engine proposal needs a cross-axis pin adjustment. The legacy
  // retry's 32-unit empty band is not a premise of that source.
  const drawing = await layout(map, engine, { intent: false, strict: true });
  expect(drawing.lanes.gap!.h).toBe(8);
  expect(drawing.nodes.a!.box[0] - drawing.nodes.m!.box[0]).toBe(10);
  expect(drawing.nodes.m!.box[1] - drawing.nodes.a!.box[1]).toBe(45);
  expect(check(map, drawing).hard).toBe(0);
});

test("a true lane overlap certifies the original hull order without charging space for the empty lane", async () => {
  const { map, engine } = compactLaneCase(true);
  // a bottom 56 > m top 54, so weak containment already refutes the two pins.
  const verify = vi.spyOn(proof, "verify");
  try {
    await expect(layout(map, engine, { intent: false })).rejects.toMatchObject({
      kind: "stated-relations",
      data: {
        status: "contradiction",
        certificate: {
          rows: expect.arrayContaining([
            expect.objectContaining({
              id: "declared-lane-order#0",
              path: "lanes.last",
            }),
          ]),
        },
      },
    });
    const check = verify.mock.calls.findIndex(
      ([expected]) => expected.proposition === "empty",
    );
    expect(verify.mock.results[check]?.value).toMatchObject({
      kind: "checked",
    });
    const submission = verify.mock.calls[check]![1] as {
      terms: {
        occurrence: { origin: string; row: { bound: { numerator: bigint } } };
      }[];
    };
    const lane = submission.terms.find(({ occurrence }) =>
      occurrence.origin.includes("lane-separation"),
    );
    expect(lane?.occurrence.row.bound.numerator).toBe(-36n * 64n);
  } finally {
    verify.mockRestore();
  }
});
