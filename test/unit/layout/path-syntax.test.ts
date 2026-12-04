import { expect, test } from "vitest";
import { parsePath } from "../../../src/layout/stages/path-syntax";
import { polylines } from "../../../src/layout/stages/paths";
import { pathEnds } from "../../../src/model/path";
import { check } from "../../../src/layout/index";
import { resolvedMaps } from "../fixtures/maps";

test.each([
  [
    "M0 0 L10 20",
    [
      ["M", [0, 0]],
      ["L", [10, 20]],
    ],
  ],
  [
    "M0,0 10,20",
    [
      ["M", [0, 0]],
      ["L", [10, 20]],
    ],
  ],
  [
    "m1 1 2 2z",
    [
      ["m", [1, 1]],
      ["l", [2, 2]],
      ["z", []],
    ],
  ],
  [
    "M0 0A10 10 0 0110 20",
    [
      ["M", [0, 0]],
      ["A", [10, 10, 0, 0, 1, 10, 20]],
    ],
  ],
  [
    "M.5.5L-1e1-2",
    [
      ["M", [0.5, 0.5]],
      ["L", [-10, -2]],
    ],
  ],
  [
    " \n M0 0 h5 v5 Z ",
    [
      ["M", [0, 0]],
      ["h", [5]],
      ["v", [5]],
      ["Z", []],
    ],
  ],
])("valid path %j parses fully", (path, expected) => {
  expect(parsePath(path).map((s) => [s.command, s.values])).toEqual(expected);
});

test.each([
  ["M0 0 L10@ 20", /number expected at 8/],
  ["M0 0 L10 20,", /trailing comma/],
  ["M0 0 L10,,20", /number expected/],
  ["L10 20", /start with a moveto/],
  ["", /empty path/],
  ["   ", /empty path/],
  ["M0 0 A10 10 0 2 1 10 20", /bad arc flag/],
  ["M0 0 A10 10 0 0.5 1 10 20", /bad arc flag/],
  ["M0 0 z 5 5", /unexpected “5”/],
  ["M0 0 L1e 5", /number expected/],
  ["M0 0 L1 5@", /unexpected “@”/],
  ["M0 0 L10", /number expected/],
  ["M0 0 X10 10", /unexpected “X”/],
])("invalid path %j is rejected: %s", (path, why) => {
  expect(() => parsePath(path)).toThrow(why);
  expect(() => polylines(path)).toThrow(/Invalid SVG path/);
});

test("playback endpoints never drop stray characters", () => {
  expect(() => pathEnds("M0 0 L10@ 20")).toThrow(/Invalid SVG path/);
  expect(pathEnds("M0,0 L10 20")).toEqual([
    [0, 0],
    [10, 20],
  ]);
});

test("check names the edge with a malformed path", () => {
  const map = structuredClone(resolvedMaps()[0].map);
  const id = Object.keys(map.edges)[0];
  map.edges[id].path = "M0 0 L10@ 20";
  expect(() => check(map, map)).toThrow(
    new RegExp(`edge “${id}”: Invalid SVG path`),
  );
});
