import { afterEach, expect, test, vi } from "vitest";
import {
  layout,
  layoutNarrow,
  LayoutBudgetError,
  LayoutError,
  isLayoutError,
  isLayoutBudgetError,
  isStatedRelationsError,
} from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { routeSides } from "../../../src/layout/route-sides.js";
import * as work from "../../../src/layout/work.js";
import type { LayoutGraph, LayoutResult } from "../../../src/layout/types.js";
import { sourceFixture } from "./fixture.js";
import free from "../../../examples/free/map.json" with { type: "json" };
import relations from "../../../examples/relations/map.json" with { type: "json" };
import sketch from "../../../examples/sketch/map.json" with { type: "json" };
import sideHints from "../../../examples/side-hints/map.json" with { type: "json" };

afterEach(() => vi.restoreAllMocks());

// Keep the full production path and shorten only the counter for small maps.
function limitTo(limit: number) {
  const make = work.layoutWork;
  return vi
    .spyOn(work, "layoutWork")
    .mockImplementation((signal) => make(signal, limit));
}

test("the attempt after the last permitted one is a budget error", () => {
  const { attempt } = work.layoutWork(undefined, 2);
  attempt();
  attempt();
  let failure: unknown;
  try {
    attempt();
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(LayoutBudgetError);
  expect(failure).toBeInstanceOf(LayoutError);
  expect(isLayoutBudgetError(failure)).toBe(true);
  expect(isLayoutError(failure)).toBe(true);
  expect(isStatedRelationsError(failure)).toBe(false);
  expect(failure).toMatchObject({ data: { limit: 2 } });
  expect(attempt).toThrow(LayoutBudgetError);
});

test.each([
  ["two engine placements and one free-arrow route", free, 3],
  ["engine, four selection trials and one route", relations, 6],
  ["engine, six axis proposals, joint placement and 20 routes", sketch, 28],
] as const)("one budget covers %s", async (_, input, count) => {
  const factory = limitTo(count - 1);
  await expect(layout(input, dagreEngine)).rejects.toBeInstanceOf(
    LayoutBudgetError,
  );
  factory.mockRestore();
  limitTo(count);
  await expect(layout(input, dagreEngine)).resolves.toHaveProperty("viewBox");
});

test.each(["width", "narrow"])(
  "%s draws share a counter, independent calls do not",
  async (kind) => {
    const factory = limitTo(1);
    const engine = { layout: vi.fn(dagreEngine.layout) };
    const source = sourceFixture();
    const resized =
      kind === "width"
        ? layout(source, engine, { widthEm: 8 })
        : layoutNarrow(source, engine, 8);
    await expect(resized).rejects.toBeInstanceOf(LayoutBudgetError);
    expect(engine.layout).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledTimes(1);
    await expect(layout(source, engine)).resolves.toHaveProperty("viewBox");
    expect(engine.layout).toHaveBeenCalledTimes(2);
  },
);

test("a blocked arrow cannot start a side search on a fresh budget", () => {
  const boxes: LayoutResult["nodes"] = {
    a: [0, 0, 10, 10],
    b: [100, 0, 10, 10],
    c: [50, 0, 10, 10],
  };
  const { attempt } = work.layoutWork(undefined, 0);
  const trySides = () =>
    routeSides(
      {
        attempt,
        boxes,
        direction: "down",
        lanes: [],
        pins: [],
        sameRank: [],
        rankGap: 64,
        crossGap: 32,
      },
      [],
      vi.fn(),
      { boxes, conflicts: ["ab"] },
      () => ["a", "b"],
    );
  expect(trySides).toThrow(LayoutBudgetError);
});

test("a pre-aborted request does not call the engine even with a custom abort reason", async () => {
  const engine = { layout: vi.fn() };
  const stop = new AbortController();
  stop.abort("superseded");
  await expect(
    layout(sourceFixture(), engine, { signal: stop.signal }),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(engine.layout).not.toHaveBeenCalled();
});

test.each([false, true])(
  "abort takes precedence when an engine settles, failed=%s",
  async (failed) => {
    const stop = new AbortController();
    const engine = {
      layout: vi.fn(async (graph: LayoutGraph) => {
        stop.abort();
        if (failed) throw Error("late failure");
        return dagreEngine.layout(graph);
      }),
    };
    await expect(
      layout(sourceFixture(), engine, { signal: stop.signal, widthEm: 8 }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(engine.layout).toHaveBeenCalledTimes(1);
  },
);

test("an abort queued by the first draw runs before the next narrow draw", async () => {
  const stop = new AbortController();
  const engine = {
    layout: vi.fn(async (graph: LayoutGraph) => {
      const result = await dagreEngine.layout(graph);
      setTimeout(() => stop.abort(), 0);
      return result;
    }),
  };
  await expect(
    layoutNarrow(sourceFixture(), engine, 8, { signal: stop.signal }),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(engine.layout).toHaveBeenCalledTimes(1);
});

test("a cancelled engine result cannot publish unsupported hints", async () => {
  const stop = new AbortController();
  const onUnsupportedHints = vi.fn();
  const engine = {
    async layout(graph: LayoutGraph) {
      const result = await dagreEngine.layout(graph);
      stop.abort();
      return result;
    },
  };
  await expect(
    layout(sideHints, engine, { signal: stop.signal, onUnsupportedHints }),
  ).rejects.toMatchObject({ name: "AbortError" });
  expect(onUnsupportedHints).not.toHaveBeenCalled();
});
