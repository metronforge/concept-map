import { expect, test, vi } from "vitest";
import type { LayoutEngine } from "../../../src/layout/types.js";

const seen = vi.hoisted(() => ({
  loaded: 0,
  prepared: 0,
  accepted: 0,
  excluded: 0,
  legacy: 0,
  compilations: 0,
  exactModel: undefined as unknown,
  fallbackModel: undefined as unknown,
  exactBudget: undefined as unknown,
  fallbackBudget: undefined as unknown,
}));
vi.mock("../../../src/layout/shadow/compile.js", async (original) => {
  const real =
    await original<typeof import("../../../src/layout/shadow/compile.js")>();
  return {
    ...real,
    compileMeasuredSource(
      ...args: Parameters<typeof real.compileMeasuredSource>
    ) {
      seen.compilations++;
      return real.compileMeasuredSource(...args);
    },
  };
});
vi.mock("../../../src/layout/difference/placement.js", async (original) => {
  seen.loaded++;
  const real =
    await original<
      typeof import("../../../src/layout/difference/placement.js")
    >();
  return {
    ...real,
    prepareMeasuredDifference(
      ...args: Parameters<typeof real.prepareMeasuredDifference>
    ) {
      seen.prepared++;
      seen.exactModel = args[0].compiled.model;
      seen.exactBudget = args[0].budget;
      const prepared = real.prepareMeasuredDifference(...args);
      if (prepared?.kind === "excluded") seen.excluded++;
      if (prepared?.kind !== "member") return prepared;
      return {
        ...prepared,
        accept(result: Parameters<typeof prepared.accept>[0]) {
          const admitted = prepared.accept(result);
          if (admitted) seen.accepted++;
          return admitted;
        },
      };
    },
  };
});
vi.mock("../../../src/layout/place-relations.js", async (original) => {
  const real =
    await original<typeof import("../../../src/layout/place-relations.js")>();
  return {
    ...real,
    placeRelations(...args: Parameters<typeof real.placeRelations>) {
      seen.legacy++;
      seen.fallbackModel = args[6]?.compiled.model;
      seen.fallbackBudget = args[6]?.budget;
      return real.placeRelations(...args);
    },
  };
});

function map(required = true, gap = 32) {
  return {
    format: 3,
    id: "bounded",
    title: "Bounded",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    edges: {},
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 18], strength: "required" },
        { kind: "pin", node: "b", at: [210, 158], strength: "required" },
        {
          kind: "relation",
          node: "b",
          side: "right",
          of: "a",
          gap,
          strength: required ? "required" : "preferred",
        },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "b"] }],
      },
    ],
  };
}

function proposal(widthExtra = 0) {
  return {
    layout: vi.fn<LayoutEngine["layout"]>(async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [120 * i, 0, width + widthExtra, height] as const,
        ]),
      ),
      edges: {},
      lanes: {},
    })),
  } as LayoutEngine & {
    layout: ReturnType<typeof vi.fn<LayoutEngine["layout"]>>;
  };
}

function untrustedFontTable(
  measure: typeof import("../../../src/layout/measure.js").measureLabel,
) {
  return {
    name: "font-table",
    measure(...args: Parameters<typeof measure>) {
      const size = measure(...args);
      return {
        ...size,
        get width() {
          return size.width;
        },
      };
    },
  };
}

test("plain and ineligible public inputs do not load the exact path; a checked graph point is used", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const plain = map();
  plain.layout.hints = [];
  const engine = proposal();
  const unhinted = await layout(plain, engine);
  await layout(unhinted, engine);
  expect(seen.loaded).toBe(0);
  const preferred = map(false);
  await layout(preferred, engine);
  expect(seen.loaded).toBe(0);

  const before = { ...seen };
  const exact = await layout(map(), engine);
  expect(seen.loaded).toBe(1);
  expect(seen.accepted - before.accepted).toBe(1);
  expect(seen.legacy - before.legacy).toBe(0);
  expect(exact.nodes.b.box.slice(0, 2)).toEqual([180, 140]);
  expect(exact.nodes.b.box[0]).not.toBe(120);
  const prior = await layout(map(), engine, {
    measureLabel: untrustedFontTable(measureLabel),
  });
  expect(seen.legacy - before.legacy).toBe(1);
  expect(prior).toEqual(exact);
});

test("engine-enlarged geometry is discarded and original contradiction is replayed", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const before = { ...seen };
  const engine = proposal(12);
  const enlarged = await layout(map(), engine);
  expect(engine.layout).toHaveBeenCalledTimes(1);
  expect(enlarged.nodes.a.box[2]).toBe(60);
  expect(seen.accepted - before.accepted).toBe(0);
  expect(seen.legacy - before.legacy).toBe(1);
  expect(seen.compilations - before.compilations).toBe(1);
  expect(seen.exactModel).toBeDefined();
  expect(seen.fallbackModel).toBe(seen.exactModel);
  expect(seen.fallbackBudget).toBe(seen.exactBudget);

  await expect(
    layout(map(), proposal(12), {
      measureLabel: untrustedFontTable(measureLabel),
    }),
  ).rejects.toMatchObject({
    kind: "stated-relations",
    data: { status: "undecided" },
  });

  const conflicting = map(true, 130);
  await expect(layout(conflicting, proposal())).rejects.toMatchObject({
    kind: "stated-relations",
    data: { status: "contradiction" },
  });
  expect(seen.excluded - before.excluded).toBe(1);
});

test("Dagre and ELK keep identical drawing, including legacy width re-entry", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const { dagreEngine } = await import("../../../src/layout/dagre.js");
  const { elkEngine } = await import("../../../src/layout/elk.js");
  for (const engine of [dagreEngine, elkEngine]) {
    const before = { ...seen };
    const source = map();
    const natural = await layout(source, engine);
    expect(natural).toEqual(
      await layout(source, engine, {
        measureLabel: untrustedFontTable(measureLabel),
      }),
    );
    expect(seen.accepted - before.accepted).toBe(1);
    const beforeWidth = { ...seen };
    const options = { widthEm: 15 };
    const sized = await layout(source, engine, options);
    expect(sized).toEqual(
      await layout(source, engine, {
        ...options,
        measureLabel: untrustedFontTable(measureLabel),
      }),
    );
    expect(seen.accepted - beforeWidth.accepted).toBe(1);
    expect(seen.legacy - beforeWidth.legacy).toBeGreaterThanOrEqual(2);
  }
});

test("an incompatible proposal order uses the old source-order retry and rotated rank stays exact", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const layoutEngine: LayoutEngine = {
    layout: async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [120 * (1 - i), 0, width, height],
        ]),
      ),
      edges: {},
      lanes: {},
    }),
  };
  const before = { ...seen };
  const rotated = { ...map(), direction: "right" };
  const actual = await layout(rotated, layoutEngine);
  expect(seen.accepted - before.accepted).toBe(0);
  expect(seen.legacy - before.legacy).toBe(1);
  expect(actual).toEqual(
    await layout(rotated, layoutEngine, {
      measureLabel: untrustedFontTable(measureLabel),
    }),
  );
  const normal = await layout(rotated, proposal());
  expect(seen.accepted - before.accepted).toBe(1);
  expect(normal).toEqual(
    await layout(rotated, proposal(), {
      measureLabel: untrustedFontTable(measureLabel),
    }),
  );
});
