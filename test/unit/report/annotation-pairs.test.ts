import { expect, test } from "vitest";
import { check } from "../../../src/layout/index.js";
import { resolvedFixture } from "../fixtures/map.js";

function at(x: number, y: number) {
  const map = resolvedFixture();
  map.scenarios[0].repeatBadges = [];
  map.callouts = {};
  map.edges.ab.label = { text: "go", at: [x, y] };
  return check(map, map, { measureLabel: () => ({ width: 20, height: 12 }) });
}

test("a label can cover a box while only touching its arrow", () => {
  const { labels } = at(35, 40);
  expect(labels.boxes).toMatchObject([
    { a: "label:ab", b: "node:a", band: "defect" },
  ]);
  expect(labels.lines).toMatchObject([
    { a: "label:ab", b: "line:ab", band: "tight" },
  ]);
});

test("one unit of space separates the label from the number without clearing the tight band", () => {
  expect(at(44, 74).steps.labels).toEqual([
    { a: "label:ab", b: "step:ab", band: "tight", gap: 0.095 },
  ]);
});
