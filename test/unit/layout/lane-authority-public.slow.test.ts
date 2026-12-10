import * as axisModel from "../../../src/layout/relations/stated-model.js";
import { expect, test, vi } from "vitest";
import type { ResolvedMap, SourceMap } from "../../../src/schema.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import {
  check,
  isSameRankContradictionError,
  isStatedRelationsError,
  layout,
} from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { LayoutBox, LayoutEngine } from "../../../src/layout/types.js";
import { laneSource } from "./lane-rank-fixture.js";

const seen = vi.hoisted(() => ({
  legacy: 0,
  accepted: 0,
  revisions: [] as {
    width: number | undefined;
    model: object;
    height: number;
  }[],
}));

vi.mock("../../../src/layout/place-relations.js", async (original) => {
  const real =
    await original<typeof import("../../../src/layout/place-relations.js")>();
  return {
    ...real,
    placeRelations(...args: Parameters<typeof real.placeRelations>) {
      seen.legacy++;
      return real.placeRelations(...args);
    },
  };
});

vi.mock("../../../src/layout/stated-source-authority.js", async (original) => {
  const real =
    await original<
      typeof import("../../../src/layout/stated-source-authority.js")
    >();
  return {
    ...real,
    prepareStatedSource(...args: Parameters<typeof real.prepareStatedSource>) {
      const authority = real.prepareStatedSource(...args);
      if (!authority) return authority;
      const { model, measurement } = authority.compiled;
      seen.revisions.push({
        width: measurement.widthEm,
        model,
        height: measurement.nodes[0]!.attachment[1],
      });
      return {
        ...authority,
        reuse(proposal: Parameters<typeof authority.reuse>[0]) {
          const reused = authority.reuse(proposal);
          if (reused) seen.accepted++;
          return reused;
        },
      };
    },
  };
});

function emptyMiddle(direction: "down" | "right", conflicting = false) {
  const source = laneSource(direction, conflicting);
  source.lanes = {
    first: source.lanes.first,
    empty: { ...source.lanes.first, label: "Empty lane" },
    second: source.lanes.second,
  };
  return source;
}

function expectOrdered(source: SourceMap, drawing: ResolvedMap) {
  const rank = source.direction === "right" ? 0 : 1;
  const extent = rank === 1 ? "h" : "w";
  const start = rank === 1 ? "y" : "x";
  const [first, empty, last] = Object.keys(source.lanes).map(
    (id) => drawing.lanes[id],
  );
  expect(first[start] + first[extent]).toBeLessThanOrEqual(empty[start]);
  expect(empty[extent]).toBeGreaterThan(0);
  expect(empty[start] + empty[extent]).toBeLessThanOrEqual(last[start]);
  for (const [id, { lane }] of Object.entries(source.nodes)) {
    if (!lane) continue;
    const bounds = drawing.lanes[lane];
    const { box } = drawing.nodes[id];
    expect(box[rank]).toBeGreaterThanOrEqual(bounds[start]);
    expect(box[rank] + box[rank + 2]).toBeLessThanOrEqual(
      bounds[start] + bounds[extent],
    );
  }
}

const engines = [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const;

for (const [name, engine] of engines)
  for (const direction of ["down", "right"] as const) {
    test(`${name}/${direction}: public lane placement orders an empty intermediate lane`, async () => {
      const source = emptyMiddle(direction);
      const before = structuredClone(source);
      const drawing = await layout(source, engine, {
        intent: false,
        strict: true,
      });
      const rank = direction === "right" ? 0 : 1;
      expect(drawing.nodes.quick.box[rank]).toBe(
        drawing.nodes.finish.box[rank],
      );
      expectOrdered(source, drawing);
      expect(check(source, drawing).hard).toBe(0);
      expect(source).toEqual(before);
    });

    test(`${name}/${direction}: positive-size nodes in ordered lanes cannot share a leading edge`, async () => {
      const source = emptyMiddle(direction, true);
      // quickEnd > quickStart and quickEnd <= firstEnd <= emptyStart
      // <= emptyEnd <= lastStart <= finishStart, regardless of engine padding.
      const outcome = await layout(source, engine, { intent: false }).catch(
        (error: unknown) => error,
      );
      expect(isSameRankContradictionError(outcome)).toBe(true);
      if (!isSameRankContradictionError(outcome))
        throw new Error("Expected source-lane contradiction");
      expect(outcome.data.conflicts).toEqual(
        expect.arrayContaining([
          expect.stringMatching(/^layout\.hints\[0\]/),
          expect.stringMatching(/^lanes\.first\b/),
          expect.stringMatching(/^lanes\.second\b/),
        ]),
      );
    });
  }

function relationSource(direction: "down" | "right") {
  return SourceMapSchema.parse({
    format: 3,
    id: "lane-source",
    title: "Original measured lanes",
    direction,
    layers: { work: { label: "Work" } },
    lanes: Object.fromEntries(
      ["first", "empty", "second"].map((id) => [
        id,
        { label: "L", layer: "work" },
      ]),
    ),
    nodes: {
      a: { label: "A", lane: "first", layer: "work" },
      b: { label: "B", lane: "second", layer: "work" },
    },
    layout: {
      hints: [
        {
          kind: "relation",
          node: "b",
          of: "a",
          side: direction === "right" ? "right" : "below",
          gap: 0,
          exact: false,
          strength: "required",
        },
      ],
    },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "", show: ["a", "b"] }],
      },
    ],
  });
}

for (const [name, engine] of engines)
  for (const direction of ["down", "right"] as const)
    test(`${name}/${direction}: route-free ordered lanes consume the measured authority`, async () => {
      const source = relationSource(direction);
      const before = { ...seen };
      const drawing = await layout(source, engine, { intent: false });
      expectOrdered(source, drawing);
      expect(
        check(source, drawing).constraints.every((claim) => claim.holds),
      ).toBe(true);
      expect(seen.accepted - before.accepted).toBe(1);
      expect(seen.legacy - before.legacy).toBe(0);
    });

function laneEngine(reversed = false) {
  const propose = vi.fn<LayoutEngine["layout"]>(
    async ({ nodes, direction }) => {
      const [first, second] = reversed ? [240, 0] : [0, 240];
      const box = (
        rank: number,
        cross: number,
        width: number,
        height: number,
      ): LayoutBox =>
        direction === "right"
          ? [rank, cross, width, height]
          : [cross, rank, width, height];
      const lane = (rank: number, extent: number) =>
        direction === "right"
          ? box(rank, 0, extent, 180)
          : box(rank, 0, 180, extent);
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }) => [
            id,
            box((id === "a" ? first : second) + 20, 35, width, height),
          ]),
        ),
        lanes: {
          first: lane(first, 110),
          empty: lane(110, 32),
          second: lane(second, 110),
        },
        edges: {},
      };
    },
  );
  return { layout: propose };
}

test("reversed engine order cannot establish source infeasibility", async () => {
  const source = relationSource("down");
  const before = { ...seen };
  const engine = laneEngine(true);
  const models = vi.spyOn(axisModel, "axisModel");
  try {
    const drawing = await layout(source, engine, { intent: false });
    expectOrdered(source, drawing);
  } catch (error) {
    if (!isStatedRelationsError(error)) throw error;
    expect(error.data.status).toBe("undecided");
  } finally {
    const views = models.mock.results.flatMap(({ value }, i) => {
      const options = models.mock.calls[i]![0];
      return options.axis === "y" && value?.sourceOccurrences
        ? [{ model: value, engine: options.engine }]
        : [];
    });
    models.mockRestore();
    expect(views.length).toBeGreaterThan(0);
    for (const { model: view, engine } of views) {
      expect(view.system.relations).toEqual(
        expect.arrayContaining([
          {
            id: "declared-lane-order#0",
            from: "a",
            to: "b",
            kind: "minimum",
            gap: 36,
          },
        ]),
      );
      for (const { id } of view.system.relations) {
        if (!id.startsWith("lane:")) continue;
        expect(engine).toBe(true);
        expect(view.relationOrigins.get(id)?.origin).toBe("engine");
      }
    }
  }
  expect(engine.layout).toHaveBeenCalledTimes(1);
  expect(seen.accepted - before.accepted).toBe(0);
  expect(seen.legacy - before.legacy).toBe(1);
  // The perfectly valid unreversed proposal is a separate source witness.
  const witness = await layout(source, laneEngine(), { intent: false });
  expectOrdered(source, witness);
  expect(check(source, witness).hard).toBe(0);
});

test("a narrow lane request remeasures and does not reuse its natural receipt", async () => {
  const source = relationSource("right");
  const engine = laneEngine();
  const before = { ...seen };
  const drawing = await layout(source, engine, { intent: false, widthEm: 16 });
  expect(engine.layout).toHaveBeenCalledTimes(2);
  const [natural, revised] = engine.layout.mock.calls.map(([graph]) => graph);
  expect(revised.nodes[0].height).toBeGreaterThan(natural.nodes[0].height);
  const [first, second] = seen.revisions.slice(-2);
  expect([first!.width, second!.width]).toEqual([undefined, 16]);
  expect(first!.model).not.toBe(second!.model);
  expect(second!.height).toBe(revised.nodes[0].height);
  expect(seen.accepted - before.accepted).toBe(1);
  expect(seen.legacy - before.legacy).toBe(1);
  expectOrdered(source, drawing);
  expect(check(source, drawing).constraints.every((claim) => claim.holds)).toBe(
    true,
  );
});

test("a checked drawing may relax engine padding around mandatory pins", async () => {
  const source = relationSource("down");
  source.layout!.hints.push(
    { kind: "pin", node: "a", at: [65, 38], strength: "required" },
    { kind: "pin", node: "b", at: [65, 108], strength: "required" },
  );
  const before = { ...seen };
  const drawing = await layout(source, laneEngine(), { intent: false });
  expect(seen.accepted - before.accepted).toBe(0);
  expect(seen.legacy - before.legacy).toBe(1);
  expect(drawing.nodes.a.box).toEqual([35, 20, 60, 36]);
  expect(drawing.nodes.b.box).toEqual([35, 90, 60, 36]);
  expectOrdered(source, drawing);
  // Source requires a 32-unit intermediary, leaving only 2 units for padding.
  expect(drawing.lanes.empty.h).toBeGreaterThanOrEqual(32);
  expect(check(source, drawing).hard).toBe(0);
});

for (const [name, engine] of engines)
  test(`${name}/right: fractional engine centering keeps the qualified fallback`, async () => {
    const source = relationSource("right");
    source.lanes.second.label = "second";
    const before = { ...seen };
    const drawing = await layout(source, engine, { intent: false });
    expectOrdered(source, drawing);
    expect(
      check(source, drawing).constraints.every((claim) => claim.holds),
    ).toBe(true);
    expect(seen.accepted - before.accepted).toBe(0);
    expect(seen.legacy - before.legacy).toBe(1);
  });
