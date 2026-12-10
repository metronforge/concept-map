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
  const built = model.axisModel;
  const intake = vi.spyOn(model, "axisModel");
  let observed: ReturnType<typeof built> | undefined;
  let released: { readonly rows: unknown } | undefined;
  intake.mockImplementation((options) => {
    const result = built(options);
    if (
      typeof result === "object" &&
      result.sourceOccurrences?.has("layout.hints[2]#0")
    ) {
      observed = result;
      released = options.input.projected;
      expect(result.sourceOccurrences.get("layout.hints[2]#0")).toBe(
        options.input.projected?.rows?.find(
          ({ occurrence }) => occurrence.id === "layout.hints[2]#0",
        )?.occurrence,
      );
    }
    return result;
  });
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
    if (!observed || typeof observed === "string")
      throw new Error("No projected axis");
    const x = observed;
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
    expect(released).toBeDefined();
    expect(released?.rows).toBeUndefined();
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

test("closing a source projection stops new work instead of recompiling original hints", async () => {
  const { buildProblem } = await import("../../../src/layout/build-problem.js");
  const { fontTableMeasurer } = await import("../../../src/layout/measure.js");
  const { placeStated } =
    await import("../../../src/layout/relations/stated-solve.js");
  const { prepareStatedSource } =
    await import("../../../src/layout/stated-source-authority.js");
  const source = exactSource(true);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const authority = prepareStatedSource(source, problem, fontTableMeasurer);
  if (!authority) throw new Error("No measured authority");
  const projection = authority.projection()();
  if (!projection || projection === "unresolved")
    throw new Error("No source projection");
  expect(projection.rows).toBeDefined();
  authority.release();
  expect(projection.rows).toBeUndefined();
  const modelIntake = vi.spyOn(model, "axisModel");
  try {
    for (const sourceRows of [() => projection, authority.projection()]) {
      expect(
        placeStated(
          {
            sourceRows,
            boxes: {},
            direction: "down",
            lanes: [],
            pins: [],
            sameRank: [],
            rankGap: 64,
            crossGap: 32,
          },
          [],
        ),
      ).toMatchObject({ status: "undecided" });
    }
    expect(modelIntake).not.toHaveBeenCalled();
  } finally {
    modelIntake.mockRestore();
    projection.release();
  }
});
