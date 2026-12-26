import { expect, test, vi } from "vitest";
import input from "../../fixtures/narrow-right-angled-budget.json" with { type: "json" };
import { SourceMapSchema, type ResolvedMap } from "../../../src/schema.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { check, layoutNarrow } from "../../../src/layout/index.js";
import { converge } from "../../../src/layout/layout-narrow.js";
import { layoutWork, optionalWork } from "../../../src/layout/work.js";

const fixture = SourceMapSchema.parse(input);
const wide = (width: number) =>
  ({ viewBox: [0, 0, width, 100] }) as unknown as ResolvedMap;

test("the search for right-angled arrows leaves a narrow layout its attempts", async () => {
  const drawing = await layoutNarrow(fixture, dagreEngine, 39);
  expect(drawing).toBeDefined();
  const textSize = drawing!.viewBox.at(-2)! / 39;
  expect(check(fixture, drawing!, { textSize }).hard).toBe(0);
});

test("optional work stops at its own limit and at the caller's abort", () => {
  const abort = new AbortController();
  const caller = layoutWork(abort.signal);
  const optional = optionalWork(caller);
  for (let i = 0; i < 1000; i++) optional.attempt!();
  expect(() => optional.attempt!()).toThrow("budget of 1000");
  expect(() => caller.attempt()).not.toThrow();
  abort.abort();
  expect(() => optionalWork(caller).attempt!()).toThrow("aborted");
});

test("resizing finishes only the drawing at a stable size", async () => {
  const sizes = [220, 230, 231];
  const finish = vi.fn((drawing: ResolvedMap) => Promise.resolve(drawing));
  const draw = () => Promise.resolve(wide(sizes.shift()!));
  const result = await converge(wide(200), 10, draw, finish);
  expect(result?.viewBox).toEqual([0, 0, 231, 100]);
  expect(finish).toHaveBeenCalledTimes(1);
});

test("resizing goes on when finishing changes the size", async () => {
  const finish = vi
    .fn((drawing: ResolvedMap) => Promise.resolve(drawing))
    .mockResolvedValueOnce(wide(240));
  const seen: number[] = [];
  const draw = (previous: ResolvedMap) => {
    seen.push(previous.viewBox.at(-2)!);
    return Promise.resolve(wide(seen.length === 1 ? 202 : 241));
  };
  const result = await converge(wide(200), 10, draw, finish);
  expect(seen).toEqual([200, 240]);
  expect(result?.viewBox).toEqual([0, 0, 241, 100]);
});

test("a drawing that fits is still finished", async () => {
  const draw = vi.fn(() => Promise.resolve(wide(100)));
  const finish = () => Promise.resolve(wide(90));
  const result = await converge(wide(100), 10, draw, finish);
  expect(result?.viewBox).toEqual([0, 0, 90, 100]);
  expect(draw).not.toHaveBeenCalled();
});
