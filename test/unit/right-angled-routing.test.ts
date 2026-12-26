import { expect, test } from "vitest";
import { check, layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { SourceMapSchema } from "../../src/schema.js";
import { polylines } from "../../src/layout/stages/paths.js";

const source = {
  format: 3,
  id: "fork",
  title: "Fork",
  layers: { main: { label: "Main" } },
  nodes: {
    start: { label: "Start", layer: "main" },
    left: { label: "Left", layer: "main" },
    right: { label: "Right", layer: "main" },
  },
  edges: {
    a: { from: "start", to: "left" },
    b: { from: "start", to: "right" },
  },
  scenarios: [
    {
      id: "run",
      label: "Run",
      steps: [
        {
          id: "all",
          title: "All",
          text: "",
          show: ["start", "left", "right"],
          edges: ["a", "b"],
        },
      ],
    },
  ],
};

function slanted(drawing: Awaited<ReturnType<typeof layout>>) {
  return Object.values(drawing.edges).flatMap((edge) =>
    polylines(edge.path).flatMap((line) =>
      line.slice(1).filter(([x, y], i) => x !== line[i][0] && y !== line[i][1]),
    ),
  ).length;
}

test.each(["down", "right"] as const)(
  "routes a Dagre fork right-angled (%s)",
  async (direction) => {
    const ordinary = await layout({ ...source, direction }, dagreEngine);
    const input = SourceMapSchema.parse({
      ...source,
      direction,
      layout: { routing: "right-angled" },
    });
    const result = await layout(input, dagreEngine);
    expect(slanted(ordinary)).toBeGreaterThan(0);
    expect(slanted(result)).toBe(0);
    expect(result.nodes).toEqual(ordinary.nodes);
    expect(check(input, result).hard).toBe(0);
  },
);

test.each([
  ["down", false, 0],
  ["down", true, 0],
  ["right", false, 0],
  ["right", true, 0],
  ["right", true, -250],
  ["down", true, -250],
] as const)(
  "separates parallel arrows at fixed boxes (%s, return %s, offset %s)",
  async (direction, returns, offset) => {
    const pins = [
      {
        kind: "pin",
        node: "start",
        at: [100 + offset, 100 + offset],
        strength: "required",
      },
      {
        kind: "pin",
        node: "right",
        at:
          direction === "right"
            ? [300 + offset, 100 + offset]
            : [100 + offset, 300 + offset],
        strength: "required",
      },
    ];
    const example = {
      ...source,
      direction,
      nodes: { start: source.nodes.start, right: source.nodes.right },
      edges: {
        a: { from: "start", to: "right" },
        b: returns
          ? { from: "right", to: "start" }
          : { from: "start", to: "right" },
      },
      scenarios: [
        {
          id: "run",
          label: "Run",
          steps: [
            {
              id: "one",
              title: "One",
              text: "",
              show: ["start", "right"],
              edges: ["a", "b"],
            },
          ],
        },
      ],
    };
    const ordinary = await layout(
      { ...example, layout: { hints: pins } },
      dagreEngine,
    );
    const input = SourceMapSchema.parse({
      ...example,
      layout: { hints: pins, routing: "right-angled" },
    });
    const drawing = await layout(input, dagreEngine);
    const paths = ["a", "b"].map((id) => polylines(drawing.edges[id].path)[0]);
    const across = direction === "down" ? 0 : 1;
    expect(drawing.nodes).toEqual(ordinary.nodes);
    expect(slanted(drawing)).toBe(0);
    expect(paths[0]).toHaveLength(2);
    expect(paths[1]).toHaveLength(2);
    expect(
      Math.abs(paths[0][0][across] - paths[1][0][across]),
    ).toBeGreaterThanOrEqual(12);
    expect(check(input, drawing).hard).toBe(0);
  },
);

test("routes a fork inside a lane without changing the lane or frame", async () => {
  const input = SourceMapSchema.parse({
    ...source,
    lanes: { work: { label: "Work", layer: "main" } },
    frames: { branch: { label: "Finish", showWith: ["left"] } },
    nodes: Object.fromEntries(
      Object.entries(source.nodes).map(([id, node]) => [
        id,
        { ...node, lane: "work" },
      ]),
    ),
  });
  const before = await layout(input, dagreEngine);
  const withRouting = SourceMapSchema.parse({
    ...input,
    layout: { routing: "right-angled" },
  });
  const after = await layout(withRouting, dagreEngine);
  expect(slanted(before)).toBeGreaterThan(0);
  expect(slanted(after)).toBe(0);
  expect(after.nodes).toEqual(before.nodes);
  expect(after.lanes).toEqual(before.lanes);
  expect(after.frames).toEqual(before.frames);
  expect(check(withRouting, after).hard).toBeLessThanOrEqual(
    check(input, before).hard,
  );
});

test("preserves authored paths even when the resolved map requests routing", async () => {
  const original = await layout(source, dagreEngine);
  const authored = {
    ...original,
    layout: { routing: "right-angled", hints: [] },
  };
  expect(await layout(authored, dagreEngine)).toEqual(authored);
});
