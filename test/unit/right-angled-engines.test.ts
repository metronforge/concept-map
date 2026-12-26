import { bookMaps, stripGeometry } from "../../scripts/comparison/maps.mjs";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { elkEngine } from "../../src/layout/elk.js";
import { check, layout, type LayoutEngine } from "../../src/layout/index.js";
import { orthogonal } from "../../src/layout/stages/orthogonal.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { SourceMapSchema } from "../../src/schema.js";

const simple = {
  format: 3,
  id: "custom",
  title: "Custom",
  layers: { body: { label: "Body" } },
  nodes: { a: { label: "A", layer: "body" }, b: { label: "B", layer: "body" } },
  edges: { go: { from: "a", to: "b" } },
  scenarios: [
    {
      id: "run",
      label: "Run",
      steps: [
        { id: "one", title: "One", text: "", show: ["a", "b"], edges: ["go"] },
      ],
    },
  ],
};

function input(frame: boolean) {
  return SourceMapSchema.parse({
    ...simple,
    ...(frame
      ? {
          frames: { box: { label: "B", showWith: ["b"] } },
          edges: { go: { from: "a", to: "box" } },
        }
      : {}),
  });
}

const custom: LayoutEngine = {
  async layout(graph) {
    const a = graph.nodes.find((n) => n.id === "a")!;
    const b = graph.nodes.find((n) => n.id === "b")!;
    return {
      nodes: { a: [0, 0, a.width, a.height], b: [160, 160, b.width, b.height] },
      lanes: {},
      edges: {
        go: {
          points: [
            [a.width / 2, a.height],
            graph.edges[0].to === "box" ? [148, 160] : [160 + b.width / 2, 160],
          ],
        },
      },
    };
  },
};

test.each([false, true])(
  "routes custom engine proposals (frame endpoint %s)",
  async (frame) => {
    const source = input(frame);
    const ordinary = await layout(source, custom);
    const opted = SourceMapSchema.parse({
      ...source,
      layout: { routing: "right-angled" },
    });
    const routed = await layout(opted, custom);
    const oldLine = polylines(ordinary.edges.go.path)[0];
    const newLine = polylines(routed.edges.go.path)[0];
    expect(orthogonal(oldLine)).toBe(false);
    expect(orthogonal(newLine)).toBe(true);
    expect(routed.nodes).toEqual(ordinary.nodes);
    expect(routed.frames).toEqual(ordinary.frames);
    expect(check(opted, routed).hard).toBe(0);
    if (frame) expect(newLine.at(-1)![0]).toBe(routed.frames.box.box[0]);
  },
);

test("keeps the existing clean ELK drawing including stated sides", async () => {
  const raw = JSON.parse(readFileSync("examples/side-hints/map.json", "utf8"));
  for (const hint of raw.layout.hints) hint.strength = "required";
  const source = SourceMapSchema.parse(raw);
  const original = await layout(source, elkEngine);
  const input = SourceMapSchema.parse({
    ...source,
    layout: { ...source.layout, routing: "right-angled" },
  });
  const opted = await layout(input, elkEngine);
  expect(opted.edges).toEqual(original.edges);
  expect(opted.nodes).toEqual(original.nodes);
  expect(
    check(input, opted).constraints.every((result) => result.holds !== false),
  ).toBe(true);
  expect(check(input, opted).lines.slanted).toEqual([]);
});

test("the shared stage separates an overlapping pinned ELK return", async () => {
  const source = SourceMapSchema.parse({
    ...simple,
    edges: { ...simple.edges, back: { from: "b", to: "a" } },
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [100, 100], strength: "required" },
        { kind: "pin", node: "b", at: [100, 300], strength: "required" },
      ],
    },
  });
  const before = await layout(source, elkEngine);
  const requested = SourceMapSchema.parse({
    ...source,
    layout: { ...source.layout, routing: "right-angled" },
  });
  const after = await layout(requested, elkEngine);
  const port = (map: typeof after, id: string) =>
    polylines(map.edges[id].path)[0][0][0];
  expect(port(before, "go")).toBe(port(before, "back"));
  expect(
    Math.abs(port(after, "go") - port(after, "back")),
  ).toBeGreaterThanOrEqual(12);
  expect(after.nodes).toEqual(before.nodes);
  expect(check(requested, after).hard).toBe(0);
});

test("keeps the ELK width proposal when only rounding affects its axis alignment", async () => {
  const { manual } = bookMaps().find(({ id }) => id === "2-2")!;
  const source = stripGeometry(manual);
  const widthEm = 22.5;
  const before = await layout(source, elkEngine, { widthEm });
  const input = SourceMapSchema.parse({
    ...source,
    layout: { ...source.layout, routing: "right-angled" },
  });
  const after = await layout(input, elkEngine, { widthEm });
  expect(after.edges).toEqual(before.edges);
  expect(check(input, after).lines.slanted).toEqual([]);
});
