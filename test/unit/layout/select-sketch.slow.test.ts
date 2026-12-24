import { expect, it } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { resolveExistingAtWidth } from "../../../src/layout/layout.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { selectSketch } from "../../../src/layout/select-sketch.js";
import { proposeJointSketch } from "../../../src/layout/propose-joint-sketch.js";

async function fixture(id: string, engine = elkEngine, widthEm?: number) {
  const source = sketchSource(bookMaps().find((map) => map.id === id)!.manual);
  const problem = buildProblem(source, measure.measure);
  const original = await engine.place!(problem);
  const { resolved: existing } = await resolveExistingAtWidth(
    source,
    engine,
    measure,
    { widthEm },
  );
  const choose = (options = {}) =>
    selectSketch(source, problem, original, existing, measure, {
      widthEm,
      ...options,
    });
  return { source, problem, original, existing, choose };
}

it("selects a certified distance gain without adding natural bends", async () => {
  const f = await fixture("2-4", dagreEngine);
  const saved = structuredClone(f.existing);
  const selected = f.choose({ maxBends: 6 });
  expect(selected.resolved).not.toBe(f.existing);
  expect(selected.choice).toMatchObject({
    variant: "joint",
    reason: "improvement",
    measures: ["pinDistance"],
    existing: { withinRank: 1, rank: 54, bends: 6 },
    joint: { withinRank: 1, rank: 54, bends: 6 },
    counts: {
      fixedCoordinates: 2,
      freeCoordinates: 22,
      fixedBoxes: 0,
      freeBoxes: 11,
    },
  });
  expect(f.existing).toEqual(saved);
});

it("retains the reserved narrow drawing when within-rank order improves", async () => {
  const f = await fixture("1-1", elkEngine, 39);
  const saved = structuredClone({
    source: f.source,
    problem: f.problem,
    original: f.original,
  });
  const proposal = proposeJointSketch(
    f.source,
    f.problem,
    f.original,
    measure,
    39,
  );
  const selected = f.choose();
  expect(selected.choice).toMatchObject({
    variant: "joint",
    reason: "improvement",
    measures: ["withinRank"],
    existing: {
      withinRank: 3,
      rank: 32,
      rawHard: 0,
      refinedHard: 0,
      bends: 32,
    },
    joint: { withinRank: 4, rank: 32, rawHard: 0, refinedHard: 0, bends: 14 },
  });
  expect(selected.resolved).toEqual(proposal.resolved);
  expect({
    source: f.source,
    problem: f.problem,
    original: f.original,
  }).toEqual(saved);
});

it("keeps the existing drawing when the certificate passes but order falls", async () => {
  const f = await fixture("6-1");
  const selected = f.choose();
  expect(selected.resolved).toBe(f.existing);
  expect(selected.choice).toMatchObject({
    variant: "existing",
    reason: "regression",
    measures: ["withinRank", "rank"],
    existing: { withinRank: 6, rank: 67 },
    joint: { withinRank: 4, rank: 65 },
  });
});

it("keeps the existing drawing when the certified proposal adds crossings", async () => {
  // At 39 em both drawings cross once. At 47 em only the proposal crosses.
  const f = await fixture("2-2", dagreEngine, 47);
  const selected = f.choose();
  expect(selected.resolved).toBe(f.existing);
  expect(selected.choice).toMatchObject({
    variant: "existing",
    reason: "regression",
    measures: ["rawCrossings", "refinedCrossings"],
    existing: { rawCrossings: 0, refinedCrossings: 0 },
    joint: { rawCrossings: 1, refinedCrossings: 1 },
  });
});

it("rejects an uncertified fallback even when its pin distance is better", async () => {
  // At 39 em the incumbent still has the engine route and a larger pin error.
  const f = await fixture("1-1", elkEngine, 39);
  // An interior terminal makes the one-route proposal fail. Its engine fallback
  // still has better pin distance, so geometry scores alone would accept it.
  const edge = f.problem.edges[0];
  const box = f.original.nodes[edge.from];
  f.original.edges[edge.id].points[0] = [
    box[0] + box[2] / 2,
    box[1] + box[3] / 2,
  ];
  const selected = f.choose();
  expect(selected.resolved).toBe(f.existing);
  expect(selected.choice).toMatchObject({
    variant: "existing",
    reason: "proposal-rejected",
    measures: [],
    counts: null,
    existing: {
      rawHard: 0,
      refinedHard: 0,
      rawCrossings: 0,
      refinedCrossings: 0,
      withinRank: 3,
      rank: 32,
      bends: 32,
    },
    // The fallback keeps the interior terminal, now a route defect.
    joint: {
      rawHard: 1,
      refinedHard: 1,
      rawCrossings: 0,
      refinedCrossings: 0,
      withinRank: 3,
      rank: 32,
      bends: 32,
    },
  });
  expect(selected.choice.existing.pinDistance).toBeCloseTo(1336.8500263210751);
  expect(selected.choice.joint.pinDistance).toBeLessThan(
    selected.choice.existing.pinDistance,
  );
  expect(selected.choice.joint.pinDistance).toBeCloseTo(1154.5935463554943);
});

it("keeps natural bend gains from being traded away for distance", async () => {
  const f = await fixture("1-1");
  const selected = f.choose({ maxBends: 8 });
  expect(selected.resolved).toBe(f.existing);
  expect(selected.choice).toMatchObject({
    variant: "existing",
    reason: "bend-limit",
    measures: ["bends"],
    existing: { bends: 8 },
    joint: { bends: 14 },
  });
});

it("keeps the existing drawing on an exact tie", async () => {
  const f = await fixture("2-4", dagreEngine);
  const proposal = proposeJointSketch(f.source, f.problem, f.original, measure);
  const selected = selectSketch(
    f.source,
    f.problem,
    f.original,
    proposal.resolved,
    measure,
  );
  expect(selected.resolved).toBe(proposal.resolved);
  expect(selected.choice).toMatchObject({
    variant: "existing",
    reason: "no-improvement",
    measures: [],
  });
});

it("reports contradictions even when the joint proposal is rejected", async () => {
  const f = await fixture("0-1");
  const dropped: string[] = [];
  f.choose({ record: (relation: { id: string }) => dropped.push(relation.id) });
  expect(dropped).toContain("sketch.test:client");
});
