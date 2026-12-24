import { expect, it } from "vitest";
import {
  check,
  describeDefects,
  layout,
  validateReferences,
} from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { checkHard } from "../../../src/layout/stages/hard-check";
import { SourceMapSchema } from "../../../src/schema";

function step(id: string, current: string[], edges = ["ab"]) {
  return { id, title: id, text: "", current, edges, show: ["a", "b"] };
}

function source(steps: ReturnType<typeof step>[], scenarios = ["main"]) {
  return SourceMapSchema.parse({
    format: 3,
    id: "background",
    title: "Background arrows",
    layers: { plain: { label: "Plain" } },
    nodes: {
      a: { label: "A", layer: "plain" },
      b: { label: "B", layer: "plain" },
      c: { label: "C", layer: "plain" },
    },
    edges: {
      ab: { from: "a", to: "b" },
      loop: { from: "b", to: "b" },
    },
    scenarios: scenarios.map((id) => ({ id, label: id, steps })),
  });
}

it("omits arrows with either end current and steps without current nodes", async () => {
  const map = source([
    step("from", ["a"]),
    step("to", ["b"], ["ab", "loop"]),
    step("empty", [], ["ab", "loop"]),
  ]);
  expect(check(map, await layout(map, dagreEngine)).backgroundArrows).toEqual(
    [],
  );
});

it("lists each background arrow once per step in the order written", async () => {
  const map = source(
    [step("two", ["c"], ["loop", "ab", "loop"]), step("one", ["c"])],
    ["second", "first"],
  );
  expect(check(map, await layout(map, dagreEngine)).backgroundArrows).toEqual([
    { scenario: "second", step: "two", edge: "loop" },
    { scenario: "second", step: "two", edge: "ab" },
    { scenario: "second", step: "one", edge: "ab" },
    { scenario: "first", step: "two", edge: "loop" },
    { scenario: "first", step: "two", edge: "ab" },
    { scenario: "first", step: "one", edge: "ab" },
  ]);
});

it("allows background arrows in strict layout without adding defects", async () => {
  const map = source([step("read", ["c"])]);
  const drawing = await layout(map, dagreEngine, { strict: true });
  const report = check(map, drawing);
  expect(report.backgroundArrows).toEqual([
    { scenario: "main", step: "read", edge: "ab" },
  ]);
  const hard = checkHard(map, drawing);
  expect(hard).not.toHaveProperty("backgroundArrows");
  expect(report.hard).toBe(0);
  expect(report.hard).toBe(hard.hard);
  expect(report.constraints).toEqual(hard.constraints);
  expect(describeDefects(report)).toEqual([]);
});

it("still rejects an arrow whose target has never appeared", () => {
  expect(() =>
    validateReferences(source([{ ...step("read", ["c"]), show: ["a"] }])),
  ).toThrow(/rule 2/);
});
