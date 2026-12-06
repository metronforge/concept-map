import { expect, it } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { stripGeometry } from "../../../scripts/comparison/maps.mjs";
import { fontTableMeasurer as measurer } from "../../../src/layout/measure.js";
import { measureSketch } from "../../../src/layout/sketch-measures.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

function clean() {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  return map;
}

it("measures an unpinned straight drawing without inventing agreement", () => {
  const map = clean();
  expect(measureSketch(stripGeometry(map), map, measurer)).toEqual({
    rawHard: 0,
    refinedHard: 0,
    rawCrossings: 0,
    refinedCrossings: 0,
    withinRank: 0,
    rank: 0,
    pinDistance: 0,
    bends: 0,
  });
});

it.each(["down", "right"] as const)(
  "counts matching and reversed sketch pairs facing %s from box centres",
  (direction) => {
    const map = clean();
    map.direction = direction;
    // Its left edge precedes A, but its centre follows A.
    map.nodes.c = { ...map.nodes.a, box: [0, 10, 270, 30] };
    const source = stripGeometry(map);
    source.layout = {
      hints: [
        { kind: "pin", node: "a", at: [35, 25], strength: "preferred" },
        { kind: "pin", node: "b", at: [35, 115], strength: "preferred" },
        { kind: "pin", node: "c", at: [135, 25], strength: "preferred" },
      ],
    };
    if (direction === "right") {
      for (const node of Object.values(map.nodes)) {
        const [x, y, w, h] = node.box;
        node.box = [y, x, h, w];
      }
      for (const hint of source.layout.hints)
        if (hint.kind === "pin") hint.at = [hint.at[1], hint.at[0]];
    }
    expect(measureSketch(source, map, measurer)).toMatchObject({
      withinRank: 1,
      rank: 2,
      pinDistance: 0,
    });
    map.nodes.b.box[direction === "right" ? 0 : 1] -= 180;
    map.nodes.c.box[direction === "right" ? 1 : 0] -= 200;
    expect(measureSketch(source, map, measurer)).toMatchObject({
      withinRank: 0,
      rank: 0,
    });
  },
);

it("ignores required pins and removes common translation from pin distance", () => {
  const map = clean();
  const source = stripGeometry(map);
  source.layout = {
    hints: [
      { kind: "pin", node: "a", at: [135, 225], strength: "preferred" },
      { kind: "pin", node: "b", at: [129, 307], strength: "preferred" },
      { kind: "pin", node: "a", at: [0, 0], strength: "required" },
    ],
  };
  // Offsets (-100,-200), (-94,-192): each is five units from their mean.
  expect(measureSketch(source, map, measurer)).toMatchObject({
    withinRank: 0,
    rank: 1,
    pinDistance: 10,
  });
});

it("retains a raw defect that refinement clears without changing the drawing", () => {
  const map = clean();
  map.edges.ab.badge = [35, 25];
  const source = stripGeometry(map);
  const saved = structuredClone({ source, map });
  expect(measureSketch(source, map, measurer, 39)).toMatchObject({
    rawHard: 1,
    refinedHard: 0,
  });
  expect({ source, map }).toEqual(saved);
});

it("counts raw clipping and contacts introduced only by refinement", () => {
  const map = clean();
  map.nodes.a.box = [6, 0, 188, 200];
  map.edges.ab.label = { text: "Go", at: [330, 30] };
  const source = stripGeometry(map);
  map.measurement = {
    name: "stale",
    labels: { ab: { left: -300, width: 12, height: 12 } },
  };
  const facts = measureSketch(source, map, measurer, 39);
  // The tall box already covers the arrow, which then runs inside its own
  // source box, and overlaps box b. The label is outside the viewport;
  // refinement brings the label inside but adds a label contact.
  // The callout at (10,4) also extends four units above the viewport in both.
  expect(facts.rawHard).toBe(5);
  expect(facts.refinedHard).toBe(5);
});

it("checks at the drawing's own width without trusting saved label sizes", () => {
  const map = clean();
  map.edges.ab.label = { text: "Go", at: [0, 80] };
  const source = stripGeometry(map);
  map.measurement = {
    name: "untrusted",
    labels: { ab: { width: 0, height: 0 } },
  };
  expect(measureSketch(source, map, measurer, 39).rawHard).toBe(0);
  map.viewBox[0] = 2000;
  expect(measureSketch(source, map, measurer, 39).rawHard).toBeGreaterThan(0);
});

it("counts crossings and bends from actual paths, separately from contacts", () => {
  const map = clean();
  map.edges.other = {
    from: "a",
    to: "b",
    path: "M60,25 H100 V80 H0 V115 H10",
  };
  expect(measureSketch(stripGeometry(map), map, measurer, 39)).toMatchObject({
    rawHard: 0,
    refinedHard: 0,
    rawCrossings: 1,
    refinedCrossings: 1,
    bends: 4,
  });
});
