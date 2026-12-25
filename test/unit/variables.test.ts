import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema, type SourceMap } from "../../src/schema";
import { validateReferences } from "../../src/schema/references";
import { stepSpan, variableRows } from "../../src/model/variables";

const hop = (step: string, set?: Record<string, unknown>) => ({
  node: "n",
  step,
  ...(set ? { set } : {}),
});
/** Euclid's algorithm on 48 and 18, up to the end of the second loop. */
const gcd = [
  hop("input", { a: 48, b: 18 }),
  hop("input"),
  hop("loop1", { r: 12 }),
  hop("loop1", { a: 18, b: 12 }),
  hop("loop1"),
  hop("loop2", { r: 6 }),
  hop("loop2", { a: 12, b: 6 }),
  hop("loop2"),
];
const source = (flow: object[], variables?: unknown): SourceMap => {
  const map = SourceMapSchema.parse({
    format: 3,
    id: "m",
    title: "M",
    layers: { l: { label: "L" } },
    nodes: { n: { label: "N", layer: "l" } },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: ["input", "loop1", "loop2", "end"].map((id) => ({
          id,
          title: id,
          text: "",
          show: ["n"],
          current: ["n"],
        })),
        variables,
        flow,
      },
    ],
  });
  validateReferences(map);
  return map;
};
const scenario = (flow: object[], variables: string[]) =>
  source(flow, variables).scenarios[0]!;

test("a step shows everything it changed, also when its last hop is a test", () => {
  const s = scenario(gcd, ["a", "b", "r"]);
  expect(variableRows(s, stepSpan(s, 1))).toEqual([
    { name: "a", value: 18, changed: true, previous: 48 },
    { name: "b", value: 12, changed: true, previous: 18 },
    { name: "r", value: 12, changed: true },
  ]);
});

test("one hop shows only its own change", () => {
  const s = scenario(gcd, ["a", "b", "r"]);
  expect(variableRows(s, { from: 5, to: 6 })).toEqual([
    { name: "a", value: 18, changed: false },
    { name: "b", value: 12, changed: false },
    { name: "r", value: 6, changed: true, previous: 12 },
  ]);
});

test("every declared variable has a row before the first hop", () => {
  const s = scenario(gcd, ["r", "a", "b"]);
  expect(variableRows(s, { from: 0, to: 0 })).toEqual([
    { name: "r", changed: false },
    { name: "a", changed: false },
    { name: "b", changed: false },
  ]);
});

test("a step without hops keeps the values and changes nothing", () => {
  const s = scenario(gcd, ["a", "b", "r"]);
  expect(variableRows(s, stepSpan(s, 3)).slice(0, 1)).toEqual([
    { name: "a", value: 12, changed: false },
  ]);
});

test("the last visit counts when the flow returns to a step", () => {
  const s = scenario(
    [hop("input", { a: 1 }), hop("loop1", { a: 2 }), hop("input", { a: 3 })],
    ["a"],
  );
  expect(stepSpan(s, 0)).toEqual({ from: 2, to: 3 });
});

test("setting an equal value or list is not a change", () => {
  const s = scenario(
    [
      hop("input", { list: [1, 2], done: false }),
      hop("loop1", { list: [1, 2], done: false }),
      hop("loop2", { list: [2, 1] }),
    ],
    ["list", "done"],
  );
  expect(variableRows(s, stepSpan(s, 1)).map((r) => r.changed)).toEqual([
    false,
    false,
  ]);
  expect(variableRows(s, stepSpan(s, 2))[0]).toEqual({
    name: "list",
    value: [2, 1],
    changed: true,
    previous: [1, 2],
  });
});

test("values after any hop equal the last value set so far", () => {
  const names = ["a", "constructor", "toString"];
  const sets = fc.array(
    fc.dictionary(fc.constantFrom(...names), fc.integer({ min: 0, max: 3 })),
    { minLength: 1, maxLength: 12 },
  );
  fc.assert(
    fc.property(sets, fc.nat(12), (all, end) => {
      const to = Math.min(end, all.length);
      const s = scenario(
        all.map((set) => hop("input", { ...set })),
        names,
      );
      for (const row of variableRows(s, { from: 0, to })) {
        const last = all
          .slice(0, to)
          .filter((set) => Object.hasOwn(set, row.name))
          .at(-1);
        expect(row.value).toBe(last?.[row.name]);
      }
    }),
    { numRuns: 50 },
  );
});

test("a hop may set only declared variables", () => {
  expect(() => source([hop("input", { x: 1 })], ["a"])).toThrow(
    "scenarios[0].flow[0].set.x: unknown variable “x”",
  );
  expect(() => source([hop("input", { x: 1 })])).toThrow("unknown variable");
  expect(() => source([], ["a", "a"])).toThrow(
    "scenarios[0].variables[1]: duplicate variable “a”",
  );
});

test("a list holds at most 12 simple values", () => {
  const list = (length: number) => Array.from({ length }, (_, i) => i);
  expect(() => source([hop("input", { a: list(12) })], ["a"])).not.toThrow();
  expect(() => source([hop("input", { a: list(13) })], ["a"])).toThrow();
  expect(() => source([hop("input", { a: [[1]] })], ["a"])).toThrow();
  expect(() => source([hop("input", { a: null })], ["a"])).toThrow();
});

test("variable names can be paths with more than one dot", () => {
  const name = "burner1.sensor.heat";
  const s = scenario([hop("input", { [name]: 80 })], [name]);
  expect(variableRows(s, stepSpan(s, 0))).toEqual([
    { name, value: 80, changed: true },
  ]);
});

test.each([".burner1", "burner1.", "burner1..heat"])(
  "rejects malformed variable path %s both as a name and as a set key",
  (name) => {
    expect(() => source([hop("input")], [name])).toThrow(/variables/);
    expect(() => source([hop("input", { [name]: 1 })], ["burner1"])).toThrow(
      /set/,
    );
  },
);
