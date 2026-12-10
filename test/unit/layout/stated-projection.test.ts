import { expect, test, vi } from "vitest";
import { layout } from "../../../src/layout/index.js";
import * as model from "../../../src/layout/relations/stated-model.js";
import * as authored from "../../../src/layout/relations/stated-rows.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

function engine(afterProposal: () => void): LayoutEngine {
  return {
    async layout({ nodes }) {
      afterProposal();
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }, i) => [
            id,
            [120 * i, 100 * i, width, height],
          ]),
        ),
        edges: {},
        lanes: {},
      };
    },
  };
}

test("public stated placement projects issued pins, facing bounds and mixed rows after engine proposal", async () => {
  const source = exactSource(true);
  const midpoint = source.layout!.hints[2]!;
  if (midpoint.kind !== "between") throw new Error("Missing midpoint fixture");
  midpoint.axes = ["x"];
  const original = authored.statedRows;
  let engineEntered = false;
  const raw = vi.spyOn(authored, "statedRows").mockImplementation((...args) => {
    if (engineEntered)
      throw new Error("Recompiled authored rows after proposal");
    return original(...args);
  });
  const intake = vi.spyOn(model, "axisModel");
  try {
    const result = await layout(
      source,
      engine(() => {
        engineEntered = true;
      }),
    );
    expect(result.nodes.m!.box[0]).toBe(180);
    expect(intake.mock.calls.length).toBeGreaterThan(0);
    expect(
      intake.mock.calls.every(([options]) => options.input.projected),
    ).toBe(true);
    const x = intake.mock.results.flatMap(({ value }) =>
      typeof value === "object" &&
      value?.sourceOccurrences?.has("layout.hints[2]#0")
        ? [value]
        : [],
    )[0]!;
    expect(x.system.relations).toEqual(
      expect.arrayContaining([
        {
          id: "layout.hints[3]#0",
          from: "a",
          to: "m",
          kind: "minimum",
          gap: 92,
        },
      ]),
    );
    expect(x.system.anchors).toEqual(
      expect.arrayContaining([
        { id: "layout.hints[1]#x", variable: "z", position: 360 },
      ]),
    );
    expect(x.rows).toContainEqual({
      kind: "linear",
      terms: [
        { variable: "a", coefficient: -2 },
        { variable: "m", coefficient: 4 },
        { variable: "z", coefficient: -2 },
      ],
      constant: 0,
    });
    const projected = intake.mock.calls[0]![0].input.projected!;
    const occurrence = projected.rows.find(
      ({ occurrence }) => occurrence.id === "layout.hints[2]#0",
    )!.occurrence;
    expect(x.sourceOccurrences.get(occurrence.id)).toBe(occurrence);
  } finally {
    raw.mockRestore();
    intake.mockRestore();
  }
});

test("a preferred rank equality reaches the actual axis from an issued selection only", async () => {
  const source = exactSource(true);
  source.layout!.hints = [
    source.layout!.hints[3]!,
    { kind: "sameRank", nodes: ["a", "m"], strength: "preferred" },
  ];
  const intake = vi.spyOn(model, "axisModel");
  try {
    const result = await layout(
      source,
      engine(() => {}),
    );
    expect(result.nodes.a!.box[1]).toBe(result.nodes.m!.box[1]);
    const selected = intake.mock.results.flatMap(({ value }) => {
      if (!value || typeof value !== "object") return [];
      const sources = value.sourceOccurrences;
      if (!sources) return [];
      return [...sources].filter(([id]) => id.startsWith("selection:"));
    });
    expect(selected.length).toBeGreaterThan(0);
    expect(
      selected.every(
        ([, occurrence]) => occurrence.origin === "layout.hints[1]:y:same-rank",
      ),
    ).toBe(true);
  } finally {
    intake.mockRestore();
  }
});
