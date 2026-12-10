import { expect, test, vi } from "vitest";
import type { LabelMeasurer, LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const calls = vi.hoisted(() => ({
  module: 0,
  mixed: 0,
  grid: 0,
  general: 0,
  offGrid: 0,
  legacy: 0,
}));

vi.mock("../../../src/layout/exact/placement.js", async (load) => {
  calls.module++;
  const real =
    await load<typeof import("../../../src/layout/exact/placement.js")>();
  return {
    prepareMeasuredExact(
      ...args: Parameters<typeof real.prepareMeasuredExact>
    ) {
      const result = real.prepareMeasuredExact(...args);
      if (result.kind === "off-grid") calls.offGrid++;
      if (result.kind !== "member") return result;
      return {
        ...result,
        accept(input: Parameters<typeof result.accept>[0]) {
          const accepted = result.accept(input);
          if (accepted) calls[result.slice]++;
          return accepted;
        },
      };
    },
  };
});

vi.mock("../../../src/layout/math/grid-lattice.js", async (load) => {
  calls.general++;
  return load();
});
vi.mock("../../../src/layout/math/affine-reduction.js", async (load) => {
  calls.general++;
  return load();
});
vi.mock("../../../src/layout/math/affine-objective.js", async (load) => {
  calls.general++;
  return load();
});

vi.mock("../../../src/layout/place-relations.js", async (load) => {
  const real =
    await load<typeof import("../../../src/layout/place-relations.js")>();
  return {
    placeRelations(...args: Parameters<typeof real.placeRelations>) {
      calls.legacy++;
      return real.placeRelations(...args);
    },
  };
});

function untrustedFontTable(measure: LabelMeasurer) {
  return {
    get name() {
      return "font-table";
    },
    measure,
  };
}

function engine(enlarge = false, reverse = false): LayoutEngine {
  return {
    layout: vi.fn<LayoutEngine["layout"]>(async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [(reverse ? 2 - i : i) * 120, 0, width + (enlarge ? 12 : 0), height],
        ]),
      ),
      edges: {},
      lanes: {},
    })),
  };
}

test("three-node sources take genuinely new checked grid and mixed admissions after the public proposal", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const plain = exactSource();
  plain.layout!.hints = [];
  const unhinted = await layout(plain, engine());
  await layout(unhinted, engine());
  const ineligible = exactSource();
  const between = ineligible.layout!.hints[2]!;
  if (between.kind !== "between")
    throw new Error("Expected the fixture subject");
  between.axes = ["x"];
  await layout(ineligible, engine());
  between.axes = ["x", "y"];
  between.strength = "preferred";
  await layout(ineligible, engine());
  await layout(exactSource(), engine(), {
    measureLabel: untrustedFontTable(measureLabel),
  });
  expect(calls.module).toBe(0);
  for (const minimum of [false, true]) {
    const slice = minimum ? "mixed" : "grid";
    const before = { ...calls };
    const source = exactSource(minimum);
    const actual = await layout(source, engine());
    expect(calls[slice] - before[slice]).toBe(1);
    expect(calls.general - before.general).toBe(0);
    expect(calls.legacy - before.legacy).toBe(0);
    expect(actual.nodes.m.box).toEqual([180, 140, 60, 36]);
    expect(actual).toEqual(
      await layout(source, engine(), {
        measureLabel: untrustedFontTable(measureLabel),
      }),
    );
  }
});

test("changed measurements are repaired and incompatible order still uses the fallback", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  for (const [enlarge, reverse] of [
    [true, false],
    [false, true],
  ] as const) {
    const before = { ...calls };
    const source = exactSource(true);
    source.direction = "right";
    const actual = await layout(source, engine(enlarge, reverse));
    expect(calls.mixed - before.mixed).toBe(0);
    expect(calls.legacy - before.legacy).toBe(1);
    if (enlarge) {
      expect(actual.nodes.a.box[2]).toBe(60);
      expect(actual.nodes.m.box).toEqual([180, 140, 60, 36]);
      await expect(
        layout(source, engine(enlarge, reverse), {
          measureLabel: untrustedFontTable(measureLabel),
        }),
      ).rejects.toMatchObject({
        kind: "stated-relations",
        data: { status: "undecided" },
      });
    } else {
      expect(actual).toEqual(
        await layout(source, engine(enlarge, reverse), {
          measureLabel: untrustedFontTable(measureLabel),
        }),
      );
    }
  }
});

test("a half-tick midpoint keeps the public grid error and the checked rational membership distinct", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const before = { ...calls };
  const source = exactSource(false, true);
  const actual = await layout(source, engine()).catch(
    (error: unknown) => error,
  );
  const prior = await layout(source, engine(), {
    measureLabel: untrustedFontTable(measureLabel),
  }).catch((error: unknown) => error);
  expect(actual).toMatchObject({
    kind: "stated-relations",
    data: { status: "grid" },
  });
  expect(prior).toMatchObject({
    kind: "stated-relations",
    data: { status: "undecided" },
  });
  expect(calls.offGrid - before.offGrid).toBe(1);
  expect(calls.grid - before.grid).toBe(0);
  await expect(layout(source, engine(), { measureLabel })).rejects.toEqual(
    actual,
  );
});

test("Dagre and ELK keep legacy public output in natural and narrow modes", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const { dagreEngine } = await import("../../../src/layout/dagre.js");
  const { elkEngine } = await import("../../../src/layout/elk.js");
  for (const placer of [dagreEngine, elkEngine])
    for (const minimum of [false, true])
      for (const widthEm of [undefined, 11]) {
        const source = exactSource(minimum);
        const options = { widthEm };
        const before = { ...calls };
        const result = await layout(source, placer, options);
        expect(
          calls[minimum ? "mixed" : "grid"] -
            before[minimum ? "mixed" : "grid"],
        ).toBe(1);
        expect(calls.legacy - before.legacy).toBe(
          widthEm === undefined ? 0 : 1,
        );
        expect(calls.general - before.general).toBe(0);
        expect(result).toEqual(
          await layout(source, placer, {
            ...options,
            measureLabel: untrustedFontTable(measureLabel),
          }),
        );
      }
});
