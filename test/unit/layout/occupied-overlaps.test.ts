import { expect, test, vi } from "vitest";
import { drawingFacts } from "@src/layout/drawing-facts.js";
import { check } from "@src/layout/index.js";
import { drawing } from "./same-rank-fixture.js";

const measure = (text: string) => ({
  width: text === "Wide" ? 50 : 10,
  height: 10,
});

function boxes(x: number) {
  const map = drawing();
  map.nodes.b.box = [x, 10, 50, 30];
  return map;
}

// The rectangles leave a three-unit gap. Only the attachment crosses it.
test.each(["visit", "callout"])(
  "keeps a %s overlap out of the rectangle report",
  (kind) => {
    const map = boxes(63);
    if (kind === "visit") {
      map.scenarios[0].display.nodeBadges = true;
      map.scenarios[0].steps[0].current = ["a"];
    } else map.callouts = { "1": ["b"] };
    const report = check(map, map);
    const facts = drawingFacts(map, map, { name: "test", measure });
    expect(facts.occupiedOverlaps).toEqual([
      {
        pair: ["a", "b"],
        box: kind === "visit" ? [63, 10, 3, 30] : [59, 10, 1, 30],
      },
    ]);
    expect(facts.pairs.filter((p) => p.kind === "overlap")).toEqual([]);
    expect(report.overlaps).toEqual([]);
    expect(report).not.toHaveProperty("occupiedOverlaps");
    expect(check(map, map)).toEqual(report);
  },
);

// The widest scenario ends at x=70. Both kinds of overlap use the same grid.
test.each([0, 1 / 128, 1 / 64])(
  "scenario text extends into the next box by %s",
  (depth) => {
    const map = boxes(70 - depth);
    map.scenarios[0].nodeLabels = { a: "Wide" };
    const measured = vi.fn(measure);
    const facts = drawingFacts(map, map, { name: "test", measure: measured });
    expect(facts.occupiedOverlaps).toEqual(
      depth > 1 / 128
        ? [{ pair: ["a", "b"], box: [70 - depth, 10, depth, 30] }]
        : [],
    );
    expect(measured).toHaveBeenCalledTimes(4);
  },
);

test("records both intersections when text extends an overlapping rectangle", () => {
  const map = boxes(55);
  map.nodes.a.label = "Wide";
  const facts = drawingFacts(map, map, { name: "test", measure });
  expect(facts.occupiedOverlaps).toEqual([
    { pair: ["a", "b"], box: [55, 10, 15, 30] },
  ]);
  expect(check(map, map).overlaps).toEqual([
    { pair: ["a", "b"], box: [55, 10, 5, 30] },
  ]);
  expect(facts.pairs.find((p) => p.kind === "overlap")?.depth).toBe(5 / 10.5);
});
