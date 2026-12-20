import { expect, test } from "vitest";
import { checkHeadings, type TextMeasurement } from "../../../src/layout/index";
import { ResolvedMapSchema, type ResolvedMap } from "../../../src/schema";

const heading = { kind: "lane", id: "row" };
const measured = { heading, measurement: "measured", uncertainty: 0 };
const lane = { label: "Lane", layer: "work", y: 0, h: 100 };
const node = { label: "A", layer: "work", lane: "row" };
const first = { id: "one", title: "First", text: "" };

function drawing(changes: Partial<ResolvedMap> = {}) {
  return ResolvedMapSchema.parse({
    format: 3,
    id: "headings",
    title: "Headings",
    viewBox: [200, 120],
    layers: { work: { label: "Work" } },
    lanes: { row: lane },
    nodes: {
      a: { ...node, box: [10, 50, 40, 30] },
      b: { ...node, box: [140, 50, 40, 30] },
    },
    scenarios: [{ id: "s", label: "Run", steps: [first] }],
    ...changes,
  });
}

function measure(): TextMeasurement {
  return {
    box: [20, 10, 40, 10],
    fontSize: 10,
    measurement: "measured",
    uncertainty: 0,
  };
}

test("uses the caller's bounds, font size and marking for clipping", () => {
  const map = drawing({ nodes: {} });
  expect(checkHeadings(map, map)).toEqual([]);
  const findings = checkHeadings(map, map, (request) => {
    expect(request).toEqual({ ...heading, text: "Lane" });
    return { ...measure(), box: [1, -2, 200, 105], uncertainty: 1 };
  });
  expect(findings).toEqual([
    {
      ...measured,
      kind: "clipped",
      overflow: { left: 0.5, top: 0.2, right: 0.7, bottom: 0.3 },
      uncertainty: 0.1,
    },
  ]);
});

test("reports a node touching the heading, including its own member", () => {
  const map = drawing({ nodes: { a: { ...node, box: [60, 10, 20, 30] } } });
  expect(checkHeadings(map, map, measure)).toEqual([
    { ...measured, kind: "node", other: "a", overlap: 0 },
  ]);
});

test("reports adjacent lane headings once in the first heading's em", () => {
  const map = drawing({
    direction: "right",
    lanes: {
      row: { ...lane, x: 0, w: 60 },
      next: { ...lane, x: 60, w: 140 },
    },
  });
  expect(
    checkHeadings(map, map, ({ id }) =>
      id === "row" ? measure() : { ...measure(), box: [60, 5, 15, 10] },
    ),
  ).toEqual([
    {
      ...measured,
      kind: "heading",
      other: { kind: "lane", id: "next" },
      overlap: 0,
    },
  ]);
});

function arrow(changes: Partial<ResolvedMap["edges"][string]>) {
  const map = drawing({
    edges: { go: { from: "a", to: "b", path: "M50 65H140", ...changes } },
  });
  map.scenarios[0].steps[0].edges = ["go"];
  return map;
}

test("reports only the deepest contact on a multi-segment path", () => {
  const map = arrow({ path: "M50 65V5H25V18H140V65" });
  expect(checkHeadings(map, map, measure)).toEqual([
    { ...measured, kind: "path", other: "go", overlap: 1 },
  ]);
});

test("reports an arrow label at its left baseline", () => {
  const map = arrow({ label: { text: "Go", at: [58, 18] } });
  expect(checkHeadings(map, map, measure)).toEqual([
    { ...measured, kind: "label", other: "go", overlap: 0.2 },
  ]);
});

test("reports a step number by its circle, excluding clear corners", () => {
  const map = arrow({ badge: [66, 20] });
  expect(checkHeadings(map, map, measure)).toEqual([
    { ...measured, kind: "badge", other: "step:go", overlap: 0.2 },
  ]);
  map.edges.go.badge = [66, 26];
  expect(checkHeadings(map, map, measure)).toEqual([]);
});

test("ignores a number no scenario displays", () => {
  const map = arrow({ badge: [20, 15] });
  map.scenarios[0].steps[0].edges = [];
  expect(checkHeadings(map, map, measure)).toEqual([]);
});

test("checks repeat badges and visit numbers in reachable states", () => {
  const map = arrow({});
  const scenario = map.scenarios[0];
  scenario.display.nodeBadges = true;
  scenario.steps.push({
    ...scenario.steps[0],
    id: "two",
    edges: [],
    current: ["a"],
  });
  scenario.repeatBadges = [{ edge: "go", step: "one", at: [68, 15] }];
  map.nodes.a.box = [10, 25, 40, 20];
  expect(checkHeadings(map, map, measure)).toEqual([
    { ...measured, kind: "badge", other: "repeat:0:one", overlap: 0 },
    { ...measured, kind: "badge", other: "node-step:0:two", overlap: 0.1 },
  ]);
});

test("allows a lane and a frame spanning multiple members", () => {
  const map = drawing({
    frames: {
      group: { label: "Team", showWith: ["a", "b"], box: [8, 25, 180, 70] },
    },
  });
  expect(checkHeadings(map, map)).toEqual([]);
});

test("allows contact with all four sides of the owner", () => {
  const map = drawing({
    nodes: {},
    lanes: { row: { ...lane, y: 50, h: 27.4 } },
  });
  const box: TextMeasurement["box"] = [6, 50, 188, 27.4];
  expect(checkHeadings(map, map, () => ({ ...measure(), box }))).toEqual([]);
});

test("anchors long headings to their own lane in rightward maps", () => {
  const map = drawing({
    direction: "right",
    lanes: { row: { ...lane, x: 80, w: 40, label: "0123456789" } },
  });
  const right = (90 + 69.51 - 120) / 10.5;
  expect(checkHeadings(map, map)).toEqual([
    {
      heading,
      kind: "clipped",
      overflow: { left: 0, top: 0, right, bottom: 0 },
      measurement: "estimated",
      uncertainty: 0,
    },
  ]);
});

test("end-anchors frame text, collapses SVG spaces and preserves case", () => {
  const map = drawing({
    lanes: {},
    nodes: {},
    frames: { f: { label: " A\t  ßa ", box: [0, 0, 20, 18], showWith: [] } },
  });
  expect(checkHeadings(map, map)).toEqual([
    {
      heading: { kind: "frame", id: "f" },
      kind: "clipped",
      overflow: { left: 1.448, top: 0, right: 0, bottom: 0 },
      measurement: "estimated",
      uncertainty: 0,
    },
  ]);
});

test("skips blank headings even when their anchor is inside a node", () => {
  const map = drawing({
    lanes: { row: { ...lane, label: " \t\n" } },
    nodes: { a: { ...node, box: [10, 0, 50, 40] } },
  });
  expect(checkHeadings(map, map)).toEqual([]);
});
