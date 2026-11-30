import { expect, it } from "vitest";
import {
  compareSketches,
  type SketchMeasures,
} from "../../../src/layout/sketch-choice.js";

const existing: SketchMeasures = {
  rawHard: 2,
  refinedHard: 3,
  rawCrossings: 4,
  refinedCrossings: 5,
  withinRank: 6,
  rank: 7,
  pinDistance: 8,
  bends: 9,
};

// A gain elsewhere must never conceal a regression in any guarded measure.
it.each([
  ["rawHard", 3],
  ["refinedHard", 4],
  ["rawCrossings", 5],
  ["refinedCrossings", 6],
  ["withinRank", 5],
  ["rank", 6],
] as const)(
  "keeps the existing sketch when %s gets worse",
  (measure, value) => {
    const joint = { ...existing, pinDistance: 0, bends: 0, [measure]: value };
    const choice = compareSketches(existing, joint);
    expect(choice.variant).toBe("existing");
    expect(choice.reason).toBe("regression");
    expect(choice.measures).toContain(measure);
  },
);

it.each([
  ["rawHard", 1],
  ["refinedHard", 2],
  ["rawCrossings", 3],
  ["refinedCrossings", 4],
  ["withinRank", 7],
  ["rank", 8],
  ["pinDistance", 7],
  ["bends", 8],
] as const)(
  "chooses the joint sketch when only %s improves",
  (measure, value) => {
    const choice = compareSketches(existing, { ...existing, [measure]: value });
    expect(choice.variant).toBe("joint");
    expect(choice.reason).toBe("improvement");
    expect(choice.measures).toContain(measure);
  },
);

it("keeps the existing sketch when all measures tie", () => {
  const choice = compareSketches(existing, { ...existing });
  expect(choice.variant).toBe("existing");
  expect(choice.reason).toBe("no-improvement");
  expect(choice.measures).toEqual([]);
});

it("keeps all guarded regressions in its explanation, despite order gains", () => {
  const choice = compareSketches(existing, {
    ...existing,
    rawHard: 3,
    refinedCrossings: 6,
    withinRank: 8,
    rank: 9,
  });
  expect(choice.variant).toBe("existing");
  expect(choice.reason).toBe("regression");
  expect(choice.measures).toEqual(["rawHard", "refinedCrossings"]);
});

it("accepts guarded gains even when distance and bends are worse", () => {
  const choice = compareSketches(existing, {
    ...existing,
    rawHard: 1,
    rank: 8,
    pinDistance: 10,
    bends: 12,
  });
  expect(choice.variant).toBe("joint");
  expect(choice.measures).toEqual(["rawHard", "rank"]);
});

it.each([
  { pinDistance: 7, bends: 10 },
  { pinDistance: 9, bends: 8 },
])("uses either secondary gain after guarded ties: %o", (secondary) => {
  expect(compareSketches(existing, { ...existing, ...secondary }).variant).toBe(
    "joint",
  );
});

it("rejects worse secondary measures when guarded measures tie", () => {
  expect(
    compareSketches(existing, { ...existing, pinDistance: 9, bends: 10 })
      .variant,
  ).toBe("existing");
});

it("does not change either measurement record", () => {
  const before = Object.freeze({ ...existing });
  const after = Object.freeze({ ...existing, withinRank: 7 });
  expect(compareSketches(before, after).variant).toBe("joint");
  expect(before).toEqual(existing);
  expect(after).toEqual({ ...existing, withinRank: 7 });
});
