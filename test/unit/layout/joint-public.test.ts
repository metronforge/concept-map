import { expect, it } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { layout } from "../../../src/layout/layout.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { measureSketch } from "../../../src/layout/sketch-measures.js";
import { sketchChoices } from "../../../src/layout/finish-sketch.js";

const source = (id: string) =>
  sketchSource(bookMaps().find((map) => map.id === id)!.manual);

it("public narrow layout accepts joint order gains after the final width pass", async () => {
  const map = source("1-1");
  const resolved = await layout(map, elkEngine, { widthEm: 39 });
  expect(measureSketch(map, resolved, measure, 39)).toMatchObject({
    rawHard: 0,
    refinedHard: 0,
    rawCrossings: 0,
    refinedCrossings: 0,
    withinRank: 4,
    rank: 32,
    bends: 14,
  });
  expect(sketchChoices.get(resolved)).toMatchObject({
    variant: "joint",
    reason: "improvement",
    measures: ["withinRank"],
    existing: { withinRank: 3, bends: 32 },
    joint: { withinRank: 4, bends: 14 },
  });
});

it("public natural layout accepts a certified distance gain with equal bends", async () => {
  const map = source("2-4");
  const saved = structuredClone(map);
  let placements = 0;
  const resolved = await layout(map, {
    ...dagreEngine,
    async place(problem) {
      placements++;
      return dagreEngine.place!(problem);
    },
  });
  const score = measureSketch(map, resolved, measure);
  expect(score).toMatchObject({ withinRank: 1, rank: 54, bends: 6 });
  expect(score.pinDistance).toBeLessThan(726.1638904533536);
  expect(placements).toBe(1);
  expect(map).toEqual(saved);
  expect(sketchChoices.get(resolved)).toMatchObject({
    variant: "joint",
    reason: "improvement",
    measures: ["pinDistance"],
  });
});

it("public natural layout retains order when the joint proposal loses it", async () => {
  const map = source("6-1");
  const resolved = await layout(map, elkEngine);
  expect(measureSketch(map, resolved, measure)).toMatchObject({
    withinRank: 6,
    rank: 67,
  });
  expect(sketchChoices.get(resolved)).toMatchObject({
    variant: "existing",
    reason: "regression",
    measures: ["withinRank", "rank"],
  });
});

it("public natural layout retains its bend limit when joint distance improves", async () => {
  const map = source("1-1");
  const resolved = await layout(map, elkEngine);
  expect(measureSketch(map, resolved, measure)).toMatchObject({
    rawHard: 0,
    rawCrossings: 0,
    bends: 8,
  });
  expect(sketchChoices.get(resolved)).toMatchObject({
    variant: "existing",
    reason: "bend-limit",
    measures: ["bends"],
  });
});

it("keeps exact pins and hand geometry outside joint selection", async () => {
  const map = source("1-1");
  for (const hint of map.layout!.hints) hint.strength = "required";
  const resolved = await layout(map, elkEngine);
  expect(sketchChoices.has(resolved)).toBe(false);
  for (const hint of map.layout!.hints) {
    if (hint.kind !== "pin") continue;
    const box = resolved.nodes[hint.node].box;
    expect([box[0] + box[2] / 2, box[1] + box[3] / 2]).toEqual(hint.at);
  }
  const hand = await layout(resolved, dagreEngine);
  expect(hand).toEqual(resolved);
  expect(sketchChoices.has(hand)).toBe(false);
});
