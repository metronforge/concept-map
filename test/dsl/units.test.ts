import { expect, test } from "vitest";
import {
  commonUnit,
  dividedUnit,
  multipliedUnit,
  RATIO,
  UNIT_MISMATCH,
  type Unit,
} from "../../src/dsl/checker/units.js";
import { isDslError } from "../../src/dsl/errors.js";
import { programFromSource } from "../../src/dsl/program.js";

const units: readonly Unit[] = [undefined, RATIO, "°C", "min"];
type Sum = Unit | typeof UNIT_MISMATCH;
const add = (a: Sum, b: Sum): Sum =>
  a === UNIT_MISMATCH || b === UNIT_MISMATCH ? UNIT_MISMATCH : commonUnit(a, b);

test("unit arithmetic obeys the laws on every pair and triple", () => {
  for (const a of units) {
    for (const b of units) {
      expect(add(a, b)).toBe(add(b, a));
      expect(multipliedUnit(a, b)).toBe(multipliedUnit(b, a));
      expect(units).toContain(multipliedUnit(a, b));
      expect(units).toContain(dividedUnit(a, b));
      expect(add(undefined, b)).not.toBe(UNIT_MISMATCH);
      expect(add(a, undefined)).not.toBe(UNIT_MISMATCH);
      for (const c of units) {
        expect(add(add(a, b), c)).toBe(add(a, add(b, c)));
        expect(multipliedUnit(multipliedUnit(a, b), c)).toBe(
          multipliedUnit(a, multipliedUnit(b, c)),
        );
      }
    }
  }
});

test("products preserve a unit only with a ratio, and division can derive one", () => {
  expect(dividedUnit("min", "min")).toBe(RATIO);
  expect(dividedUnit(RATIO, RATIO)).toBe(RATIO);
  expect(dividedUnit("min", RATIO)).toBe("min");
  expect(dividedUnit("min", "°C")).toBeUndefined();
  expect(dividedUnit("min", undefined)).toBeUndefined();
  expect(multipliedUnit("min", RATIO)).toBe("min");
  expect(multipliedUnit("min", "min")).toBeUndefined();
  expect(multipliedUnit("min", undefined)).toBeUndefined();
  expect(commonUnit(RATIO, "ratio")).toBe(UNIT_MISMATCH);
});

const model = `value Temperature = number unit "°C"
value Duration = number unit "min"
entity Oven {
  temp: Temperature = 38
  plainNumber: number = 37
  samples: set of Temperature
}
entity Timer { left: Duration = 2 }
oven: Oven
timer: Timer
`;

function mismatch(source: string, message: string) {
  try {
    programFromSource(model + source);
    expect.unreachable();
  } catch (error) {
    if (!isDslError(error)) throw error;
    expect(error.code).toBe("unit-mismatch");
    expect(error.kind).toBe("model");
    expect(error.message).toContain(message);
    expect(error.fix).toBeUndefined();
  }
}

test.each([
  ["+", "define mixed() = oven.temp + timer.left"],
  ["-", "define mixed() = oven.temp - timer.left"],
  ["<", "rule cold = oven.temp < timer.left"],
  ["<=", "rule cold = oven.temp <= timer.left"],
  [">", "rule cold = oven.temp > timer.left"],
  [">=", "rule cold = oven.temp >= timer.left"],
  ["==", "rule different = oven.temp == timer.left"],
  ["!=", "rule different = oven.temp != timer.left"],
  ["in", "rule different = oven.temp in { timer.left }"],
  ["min", "define mixed() = min(oven.temp, timer.left)"],
  ["max", "define mixed() = max(1, oven.temp, timer.left)"],
  ["set literal", "define mixed() = { oven.temp, timer.left }"],
])("%s refuses two different known units", (_, source) => {
  mismatch(source, "oven.temp is in °C, but timer.left is in min");
});

test.each([
  ["effect", "op bake() { effect oven.temp := timer.left }", "oven.temp"],
  [
    "start",
    'scenario "Bake" { start { oven.temp = timer.left } }',
    "oven.temp",
  ],
  ["default", "entity Spare { temp: Temperature = timer.left }", "Spare.temp"],
  [
    "definition argument",
    "define warm(t: Temperature) = t > 1\nrule hot = warm(timer.left)",
    'argument "t" of warm',
  ],
  [
    "operation argument",
    'op bake(t: Temperature)\nscenario "Bake" { step "Bake": bake(timer.left) }',
    'argument "t" of bake',
  ],
  [
    "set element",
    "op bake() { effect oven.samples := { timer.left } }",
    "an element of oven.samples",
  ],
])("%s reports the unit the target needs", (_, source, target) => {
  mismatch(source, `${target} must be in °C, got timer.left in min`);
});

test("a typed set also checks inserted, removed and queried elements", () => {
  for (const op of ["+", "-"])
    mismatch(
      `define wrong() = oven.samples ${op} timer.left`,
      "is in °C, but timer.left is in min",
    );
  mismatch("rule wrong = timer.left in oven.samples", "timer.left is in min");
});

test("definition results, negation and ratios keep their unit", () => {
  mismatch(
    "define temp() = -oven.temp\nrule cold = temp() < timer.left",
    "temp() is in °C, but timer.left is in min",
  );
  mismatch(
    "rule same = oven.temp == timer.left / timer.left",
    "oven.temp is in °C, but timer.left / timer.left is a ratio",
  );
  mismatch(
    "rule same = oven.temp == timer.left * (oven.temp / oven.temp)",
    "is in min",
  );
  mismatch(
    "rule same = oven.temp == timer.left / (oven.temp / oven.temp)",
    "is in min",
  );
});

test("plain numbers, literals and products are unknown at the checker boundary", () => {
  expect(() =>
    programFromSource(
      model +
        `
rule warmer = oven.temp > 37.5
rule plain = oven.temp > oven.plainNumber
rule ratio = oven.temp / oven.temp == oven.plainNumber
op scale() {
  effect oven.temp := oven.temp * 2
  effect oven.plainNumber := timer.left
}
op accept() {
  effect oven.temp := oven.plainNumber
  effect oven.temp := oven.temp * timer.left
  effect oven.temp := oven.temp / timer.left
}
`,
    ),
  ).not.toThrow();
});
