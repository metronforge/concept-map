import { expect, it } from "vitest";
import { guardSketchScores } from "../../../scripts/sketches/guard.mjs";

const clear = () => ({
  preferredWithinRankOrder: { matching: 32 },
  preferredRankOrder: { matching: 460 },
  meanTranslatedPinDistance: 0,
  preferredHardDefects: 0,
  preferredCrossings: 0,
  preferredBends: 0,
});

it.each([
  ["elk", undefined, { preferredRankOrder: { matching: 437 } }, "rank order"],
  [
    "elk",
    39,
    { preferredWithinRankOrder: { matching: 24 } },
    "within-rank order",
  ],
  [
    "dagre",
    undefined,
    { meanTranslatedPinDistance: 220.724341 },
    "pin distance",
  ],
  [
    "dagre",
    39,
    { preferredWithinRankOrder: { matching: 19 } },
    "within-rank order",
  ],
] as const)(
  "%s at %s refuses a regression on %s",
  (engine, width, old, measure) => {
    expect(() =>
      guardSketchScores({ ...clear(), ...old }, engine, width),
    ).toThrow(measure);
  },
);

it.each([
  "preferredHardDefects",
  "preferredCrossings",
  "preferredBends",
] as const)("an order gain cannot hide a regression in %s", (measure) => {
  expect(() =>
    guardSketchScores({ ...clear(), [measure]: 1000 }, "dagre", 39),
  ).toThrow();
});

it("accepts better measurements at both recorded widths with either engine", () => {
  for (const engine of ["elk", "dagre"])
    for (const width of [undefined, 39])
      expect(() => guardSketchScores(clear(), engine, width)).not.toThrow();
});
