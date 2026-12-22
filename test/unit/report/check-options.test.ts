import { expect, test } from "vitest";
import { check } from "../../../src/layout/index";
import { checkHard } from "../../../src/layout/stages/hard-check";
import { checkLabels } from "../../../src/layout/stages/label-check";
import { resolvedMaps } from "../fixtures/maps";

const { map } = resolvedMaps()[0];
const all = [
  (o: object) => check(map, map, o),
  (o: object) => checkHard(map, map, o),
  (o: object) => checkLabels(map, map, o),
];

test.each([
  ["textSize", Number.NaN],
  ["textSize", Infinity],
  ["textSize", 0],
  ["textSize", -12],
  ["margin", Number.NaN],
  ["margin", -Infinity],
  ["margin", -0.1],
  ["tolerance", Number.NaN],
  ["tolerance", Infinity],
  ["tolerance", -1],
  ["textSize", "12"],
])("invalid %s = %s is rejected by every check", (name, value) => {
  for (const run of all)
    expect(() => run({ [name]: value })).toThrow(
      new RegExp(`CheckOptions\\.${name} must be a finite number`),
    );
});

test("thresholds that overflow at a valid textSize are rejected", () => {
  for (const run of all)
    expect(() => run({ textSize: 1e300, margin: 1e10 })).toThrow(RangeError);
});

test("defaults and a valid non-default tolerance report finite numbers", () => {
  for (const options of [
    {},
    { tolerance: 0, margin: 0 },
    { tolerance: 2, textSize: 20 },
  ]) {
    const full = check(map, map, options);
    const json = JSON.stringify(full);
    // A share is null only when there is nothing to count (no return arrows).
    expect(json.replaceAll('"share":null', "")).not.toMatch(
      /null|NaN|Infinity/,
    );
    expect(checkLabels(map, map, options)).toEqual({
      labels: full.labels,
      steps: full.steps,
    });
  }
});

test("a larger tolerance can only turn defects into tight contacts", () => {
  const strict = check(map, map, { tolerance: 0 });
  const loose = check(map, map, { tolerance: 5 });
  const defects = (r: typeof strict) =>
    [...Object.values(r.labels), ...Object.values(r.steps)]
      .flat()
      .filter((c) => c.band === "defect").length;
  expect(defects(loose)).toBeLessThanOrEqual(defects(strict));
});
