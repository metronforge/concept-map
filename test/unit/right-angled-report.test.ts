import { expect, test } from "vitest";
import { check, fontTableMeasurer } from "../../src/layout/index.js";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema.js";

import { rightAngleScreen } from "../../src/layout/route/right-angle-screen.js";

const drawing = ResolvedMapSchema.parse({
  format: 3,
  id: "slope",
  title: "Slope",
  viewBox: [170, 100],
  layers: { main: { label: "Main" } },
  nodes: {
    start: { label: "A", layer: "main", box: [10, 10, 30, 30] },
    finish: { label: "B", layer: "main", box: [120, 45, 30, 30] },
  },
  edges: { go: { from: "start", to: "finish", path: "M40,25 L120,60" } },
  scenarios: [
    {
      id: "show",
      label: "Show",
      steps: [
        {
          id: "one",
          title: "One",
          text: "",
          show: ["start", "finish"],
          edges: ["go"],
        },
      ],
    },
  ],
});

test("slanted arrows are listed only for requested routing and do not affect hard", () => {
  const source = ResolvedMapSchema.parse({
    ...drawing,
    layout: { routing: "right-angled" },
  });
  const ordinary = check(drawing, drawing);
  const requested = check(source, drawing);
  expect(ordinary.lines).not.toHaveProperty("slanted");
  expect(requested.lines.slanted).toEqual(["go"]);
  expect(requested.hard).toBe(ordinary.hard);
});

test("counts an overlapping return as a candidate defect even at common ends", async () => {
  const source = SourceMapSchema.parse({
    format: drawing.format,
    id: drawing.id,
    title: drawing.title,
    layers: drawing.layers,
    scenarios: drawing.scenarios,
    nodes: {
      start: { label: "A", layer: "main" },
      finish: { label: "B", layer: "main" },
    },
    edges: {
      go: { from: "start", to: "finish" },
      back: { from: "finish", to: "start" },
    },
    layout: { routing: "right-angled" },
  });
  const ordinary = ResolvedMapSchema.parse({
    ...drawing,
    edges: {
      ...drawing.edges,
      back: { ...source.edges.back, path: "M120,55 L40,20" },
    },
  });
  const overlay = ResolvedMapSchema.parse({
    ...ordinary,
    edges: {
      ...ordinary.edges,
      back: { ...source.edges.back, path: "M120,60 L40,25" },
    },
  });
  expect(check(source, ordinary).hard).toBe(0);
  expect(check(source, overlay).hard).toBe(0);
  const accepts = await rightAngleScreen(source, ordinary, fontTableMeasurer);
  expect(accepts(ordinary)).toBe(true);
  expect(accepts(overlay)).toBe(false);
});
