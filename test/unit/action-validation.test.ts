import { expect, test } from "vitest";
import { test as property, fc } from "@fast-check/vitest";
import { reduce } from "../../src/model/state.js";
import { derive, initialState, type Action } from "../../src/index";
import { resolvedFixture } from "./fixtures/map";

const fields = [
  ["go", "step"],
  ["scenario", "index"],
  ["concept", "scenario"],
  ["concept", "step"],
] as const;
const actionFor = (type: string, field: string, value: unknown) =>
  ({ type, scenario: 0, step: 0, [field]: value }) as Action;
const invalid = [
  NaN,
  Infinity,
  -Infinity,
  0.5,
  -0.5,
  "1",
  null,
  undefined,
  true,
  {},
  [],
  1n,
  Symbol("index"),
];

test.each(fields)(
  "rejects invalid %s.%s before changing state",
  (type, field) => {
    const map = resolvedFixture();
    const state = Object.freeze({ ...initialState, step: 1 });
    for (const value of invalid) {
      const run = () => reduce(map, state, actionFor(type, field, value));
      expect(run).toThrow(RangeError);
      expect(run).toThrow(`${type}.${field}`);
      expect(state).toEqual({ scenario: 0, step: 1, mode: "step" });
    }
  },
);

// Masking MC/DC for the index guard: number/integer (0), number/fraction
// (0.5), non-number ("0"). Each condition can independently reject input.
test.each([0, 0.5, "0"])("index guard decisions for %s", (step) => {
  const run = () =>
    reduce(resolvedFixture(), initialState, { type: "go", step } as Action);
  if (step === 0) expect(run().step).toBe(0);
  else expect(run).toThrow(RangeError);
});

property.prop([fc.double()])(
  "arbitrary numeric indices clamp or reject without mutation",
  (value) => {
    const map = resolvedFixture();
    map.scenarios.push({
      ...map.scenarios[0],
      steps: [map.scenarios[0].steps[0]],
    });
    const state = Object.freeze({ scenario: 0, step: 1, mode: "all" as const });
    for (const [type, field] of fields) {
      const run = () => reduce(map, state, actionFor(type, field, value));
      if (Number.isInteger(value)) {
        const expected = value < 0 ? 0 : value >= 1 ? 1 : 0;
        const next = run();
        expect(next[field === "index" ? "scenario" : field]).toBe(expected);
        expect(() => derive(map, next)).not.toThrow();
      } else expect(run).toThrow(RangeError);
      expect(state).toEqual({ scenario: 0, step: 1, mode: "all" });
    }
  },
);

test.each([
  {},
  { type: "unknown" },
  { type: "mode", mode: "unknown" },
  { type: "mode" },
  null,
])("rejects unknown runtime actions and modes: %j", (action) => {
  const state = Object.freeze({ ...initialState, step: 1 });
  expect(() => reduce(resolvedFixture(), state, action as Action)).toThrow(
    TypeError,
  );
  expect(state).toEqual({ scenario: 0, step: 1, mode: "step" });
});

test.each([-Number.MAX_VALUE, -1, -0, 0, 1, 2, Number.MAX_VALUE])(
  "supported integer %s clamps before concept step lookup",
  (value) => {
    const map = resolvedFixture();
    map.scenarios.push({
      ...map.scenarios[0],
      steps: [map.scenarios[0].steps[0]],
    });
    const last = value >= 1 ? 1 : 0;
    expect(reduce(map, initialState, { type: "go", step: value }).step).toBe(
      last,
    );
    expect(
      reduce(map, initialState, { type: "scenario", index: value }),
    ).toEqual({
      scenario: last,
      step: 0,
      mode: "step",
    });
    expect(
      reduce(map, initialState, {
        type: "concept",
        scenario: value,
        step: value,
      }),
    ).toEqual({
      scenario: last,
      step: 0,
      mode: "step",
    });
  },
);
