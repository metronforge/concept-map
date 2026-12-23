import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  nodeStepAnchors,
  calloutAnchors,
  TEXT,
  STEP_RADIUS,
  CALLOUT_RADIUS,
} from "../../src/layout/node-attachments";
import { derive } from "../../src/model/frame";
import { initialState } from "../../src/model/state";
import { calloutPoint } from "../../src/render/positions";
import { resolvedFixture } from "./fixtures/map";

test("both circles scale by the checked radius per em", () => {
  const css = readFileSync("css/concept-map.css", "utf8");
  const rule = css.match(
    /\.map-ui \.map svg\[font-size\] \.badge circle,\s*\.map-ui \.map svg\[font-size\] \.callout circle\s*\{\s*r: calc\(1em \* ([\d.]+) \/ ([\d.]+)\);/,
  );
  expect(rule).not.toBeNull();
  const ratio = Number(rule![1]) / Number(rule![2]);
  expect(ratio).toBe(STEP_RADIUS / TEXT);
  expect(ratio).toBe(CALLOUT_RADIUS / TEXT);
});

test.each([10.5, 21])(
  "visits and callouts agree with checked centres at %s",
  (textSize) => {
    const map = resolvedFixture();
    map.nodes.a.box = [10, 20, 100, 40];
    const box = map.nodes.a.box;
    const story = map.scenarios[0];
    map.scenarios = [story];
    story.display.nodeBadges = true;
    story.repeatBadges = [];
    story.steps = ["one", "two"].map((id) => ({
      ...story.steps[0],
      id,
      current: ["a"],
      edges: [],
    }));
    map.callouts = { 1: ["a"], 12: ["a"] };
    const frame = derive(map, { ...initialState, step: 1 }, { textSize });
    const visits = frame.badges.map(({ x, y }) => [x, y]);
    const markers = [0, 1].map((i) => calloutPoint(box, i, textSize));
    expect(visits).toEqual(
      nodeStepAnchors(map, textSize, { a: box }).map((b) => b.at),
    );
    expect(markers).toEqual(
      calloutAnchors(map, textSize, { a: box }).map((b) => b.at),
    );
    expect([...visits, ...markers]).toEqual(
      textSize === 21
        ? [
            [106, 24],
            [66, 24],
            [18, 28],
            [58, 28],
          ]
        : [
            [108, 22],
            [88, 22],
            [14, 24],
            [34, 24],
          ],
    );
  },
);
