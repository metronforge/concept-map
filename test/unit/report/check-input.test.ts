import { expect, it } from "vitest";
import sourceSchema from "../../../source-map.schema.json" with { type: "json" };
import { LayoutError, check } from "../../../src/layout/index";
import { ResolvedMapSchema, SourceMapSchema } from "../../../src/schema";
import type { SourceMap } from "../../../src/schema";

const source = SourceMapSchema.parse({
  format: 3,
  id: "check-input",
  title: "Check input",
  layers: { plain: { label: "Plain" } },
  nodes: {
    left: { label: "Left", layer: "plain" },
    middle: { label: "Middle", layer: "plain" },
    right: { label: "Right", layer: "plain" },
  },
  layout: {
    hints: [{ kind: "between", node: "middle", of: ["left", "right"] }],
  },
  scenarios: [
    {
      id: "main",
      label: "Main",
      steps: [{ id: "start", title: "Start", text: "", show: ["left"] }],
    },
  ],
});
const resolved = ResolvedMapSchema.parse({
  ...source,
  viewBox: [280, 100],
  nodes: {
    left: { ...source.nodes.left, box: [10, 20, 60, 40] },
    middle: { ...source.nodes.middle, box: [110, 20, 60, 40] },
    right: { ...source.nodes.right, box: [210, 20, 60, 40] },
  },
});

const defaultedFields = Object.entries(sourceSchema.properties).flatMap(
  ([key, property]) => ("default" in property ? [key] : []),
);

function expectParseError(
  input: SourceMap,
  path: string,
  schema = "SourceMapSchema",
) {
  expect(() => check(input, resolved)).toThrow(LayoutError);
  expect(() => check(input, resolved)).toThrow(
    expect.objectContaining({
      kind: "unparsed-source",
      message: expect.stringContaining(`${schema}.parse`),
      data: { path },
    }),
  );
}

it.each(defaultedFields)("explains a missing source.%s default", (field) => {
  const input = JSON.parse(JSON.stringify(source));
  delete input[field];
  expectParseError(input, field);
});

it("explains a source with all root defaults omitted", () => {
  const input = JSON.parse(JSON.stringify(source));
  for (const field of defaultedFields) delete input[field];
  expect(() => check(input, resolved)).toThrow(LayoutError);
  expect(() => check(input, resolved)).toThrow(/SourceMapSchema\.parse/);
});

it.each(["show", "current", "edges"])(
  "explains a missing step %s default",
  (field) => {
    const input = JSON.parse(JSON.stringify(source));
    delete input.scenarios[0].steps[0][field];
    expectParseError(input, `scenarios[0].steps[0].${field}`);
  },
);

it.each(["at", "axes"])("explains a missing between %s default", (field) => {
  const input = JSON.parse(JSON.stringify(source));
  delete input.layout.hints[0][field];
  expectParseError(input, `layout.hints[0].${field}`);
});

const hintDefaults = [
  [{ kind: "free", edge: "ab" }, "strength"],
  [{ kind: "sameRank", nodes: ["left", "right"] }, "strength"],
  [{ kind: "pin", node: "left", at: [40, 40] }, "strength"],
  [{ kind: "side", edge: "ab", end: "from", side: "right" }, "strength"],
  [{ kind: "relation", node: "left", of: "middle", side: "left" }, "strength"],
  [{ kind: "align", nodes: ["left", "right"], same: "y" }, "strength"],
  [{ kind: "between", node: "middle", of: ["left", "right"] }, "strength"],
  [
    { kind: "equalSpacing", nodes: ["left", "middle", "right"], axis: "x" },
    "strength",
  ],
  [{ kind: "align", nodes: ["left", "right"], same: "y" }, "anchor"],
  [{ kind: "relation", node: "left", of: "middle", side: "left" }, "exact"],
] as const;

it.each(hintDefaults)(
  "explains a missing default in %j (%s)",
  (hint, field) => {
    const parsed = SourceMapSchema.parse({
      ...source,
      layout: { hints: [hint] },
    });
    const input = JSON.parse(JSON.stringify(parsed));
    delete input.layout.hints[0][field];
    expectParseError(input, `layout.hints[0].${field}`);
  },
);

it("points a hand drawing with missing defaults to the resolved schema", () => {
  const input = JSON.parse(JSON.stringify(resolved));
  delete input.lanes;
  expectParseError(input, "lanes", "ResolvedMapSchema");
  expect(check(ResolvedMapSchema.parse(input), resolved)).toEqual(
    check(resolved, resolved),
  );
});

it("judges the parsed source and parsed resolved map the same way", () => {
  const report = check(source, resolved);
  expect(report.hard).toBe(0);
  expect(report.constraints).toEqual([
    expect.objectContaining({ kind: "between", holds: true }),
  ]);
  expect(check(resolved, resolved)).toEqual(report);
});

it("points to a missing current list in a later scenario", () => {
  const input = JSON.parse(JSON.stringify(source));
  input.scenarios.push({ ...structuredClone(input.scenarios[0]), id: "later" });
  delete input.scenarios[1].steps[0].current;
  expectParseError(input, "scenarios[1].steps[0].current");
});
