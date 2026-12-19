import { readFileSync } from "node:fs";
import { layout, fontTableMeasurer } from "../../src/layout/index";
import { converge } from "../../src/layout/layout-narrow";
import { atWidth } from "../../src/layout/width";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema";

// Use wider glyphs in the narrow host. The wrapped block is taller than
// the gap, even where SVG length measurement ignores letter spacing.
export const spacedLabels = {
  content: `
    .map-ui .etext { font-family: serif }
    @container (max-width: 700px) {
      .map-ui .etext { font-family: monospace; letter-spacing: 6px }
    }`,
};

/** Intentional wide label defect and a clean alternate drawing of the same map. */
export function candidateMaps() {
  const wide = ResolvedMapSchema.parse(
    JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
  );
  wide.lanes = {};
  wide.frames = {};
  for (const node of Object.values(wide.nodes)) delete node.lane;
  wide.scenarios[0].repeatBadges = [];
  // Callout markers sit on a box corner; these boxes touch the viewport edge.
  wide.callouts = {};
  wide.viewBox = [1200, 200];
  wide.nodes.a.box = [0, 0, 1200, 88];
  wide.nodes.b.box = [0, 112, 1200, 88];
  wide.edges.ab.path = "M35 88 V112";
  wide.edges.ab.label = { text: "fill in limits", at: [1124, 104] };
  const narrow = structuredClone(wide);
  narrow.viewBox = [300, 400];
  narrow.nodes.a.box = [0, 0, 300, 50];
  narrow.nodes.b.box = [0, 350, 300, 50];
  narrow.edges.ab.path = "M35 50 V350";
  narrow.edges.ab.label = { text: "fill in limits", at: [70, 200] };
  return { wide, narrow };
}

// Keep the plain and intent-aware variants on the same six-draw rule.
export async function refinementCase(name: string, variant: string) {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync(`examples/${name}/map.json`, "utf8")),
  );
  const engine = variant.startsWith("dagre") ? dagreEngine : elkEngine;
  const intent = !variant.endsWith("-plain");
  const original = await layout(source, engine, { intent });
  const narrow = (widthEm: number) =>
    converge(original, widthEm, (prev) =>
      layout(source, engine, {
        intent,
        measureLabel: atWidth(fontTableMeasurer, prev, widthEm),
      }),
    );
  return { source, original, narrow };
}

export const negativePins = () =>
  SourceMapSchema.parse({
    format: 3,
    id: "negative-pins",
    title: "Negative pins",
    layers: { service: { label: "Service" } },
    nodes: {
      a: { label: "A", layer: "service" },
      b: { label: "B", layer: "service" },
    },
    edges: { ab: { from: "a", to: "b", label: "go" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          { id: "start", title: "Start", text: "Start", show: ["a"] },
          {
            id: "end",
            title: "End",
            text: "End",
            show: ["a", "b"],
            edges: ["ab"],
          },
        ],
      },
    ],
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [-100, -100], strength: "required" },
        { kind: "pin", node: "b", at: [250, 100], strength: "required" },
      ],
    },
  });
