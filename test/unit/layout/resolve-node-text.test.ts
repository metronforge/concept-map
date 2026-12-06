import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { resolveMeasured } from "../../../src/layout/resolve-measured.js";
import { placedNodeText } from "../../../src/layout/measured-node-text.js";
import { resolveJointSketch } from "../../../src/layout/resolve-joint-sketch.js";
import { layout } from "../../../src/layout/layout.js";
import { layoutGraph } from "../../../src/layout/graph.js";
import type { LabelMeasurer, LayoutResult } from "../../../src/layout/types.js";

// Missing construction partition from iteration 1: supplied scenario ink can
// cross the viewport although the engine's rectangles fit. Dropping measured
// occupied bounds during resolution must fail these independent corner checks.
test.each(
  [false, true].flatMap((pinned) =>
    ["injected", "composed", "joint"].map((path) => ({
      pinned,
      path,
    })),
  ),
)(
  "constructs a viewport around scenario ink ($path, pinned=$pinned)",
  async ({ pinned, path }) => {
    const source = SourceMapSchema.parse({
      format: 3,
      id: "viewport-ink",
      title: "Viewport ink",
      layers: { service: { label: "Service" } },
      nodes: { a: { label: "A", tag: "Tag", layer: "service" } },
      scenarios: [
        {
          id: "all",
          label: "All",
          nodeLabels: { a: "Wide" },
          display: { nodeBadges: false },
          steps: [{ id: "show", title: "Show", text: "", show: ["a"] }],
        },
      ],
      ...(pinned
        ? {
            layout: {
              hints: [
                {
                  kind: "pin",
                  node: "a",
                  at: [130, 125],
                  strength: "required",
                },
              ],
            },
          }
        : {}),
    });
    const measure: LabelMeasurer = (text) => ({
      width: text === "Wide" ? 150 : 10,
      height: text === "Wide" ? 120 : 10,
      left: text === "Wide" ? -70 : 0,
      ascent: text === "Wide" ? 80 : 8,
    });
    const graph = layoutGraph(source, measure);
    const placement: LayoutResult = {
      nodes: { a: [100, 100, 60, 50] },
      edges: {},
      lanes: {},
    };
    const before = structuredClone({ source, graph, placement });
    const measurer = { name: "host", measure };
    // Absence/presence pair: the resolver does not guess text bounds itself.
    const unmeasured = resolveMeasured(source, graph, placement, measurer);
    expect(unmeasured.viewBox).toEqual(pinned ? [176, 166] : [92, 82]);
    const result =
      path === "joint"
        ? resolveJointSketch(source, graph, placement, measurer)
        : resolveMeasured(
            source,
            graph,
            placement,
            measurer,
            path === "composed"
              ? placedNodeText(source, placement.nodes, measurer)
              : () => [
                  {
                    box: [40, 37, 150, 120],
                    fontSize: 12.5,
                    measurement: "measured",
                    uncertainty: 0,
                  },
                ],
          );
    if (!pinned && path === "composed") {
      // The public engine contract requires boxes to match measured sizes.
      const automatic = await layout(
        source,
        {
          layout: async (input) => ({
            ...placement,
            nodes: {
              a: [100, 100, input.nodes[0].width, input.nodes[0].height],
            },
          }),
        },
        { measureLabel: measurer },
      );
      expect(automatic.nodes.a.box[0] - 60).toBeGreaterThanOrEqual(0);
      expect(automatic.nodes.a.box[1] - 63).toBeGreaterThanOrEqual(0);
    }
    const [x, y] = result.nodes.a.box;
    const [left, top, width, height] =
      result.viewBox.length === 2 ? [0, 0, ...result.viewBox] : result.viewBox;
    // Renderer's tagged-label baseline is y + 17 and its x anchor is x + 10.
    for (const [cx, cy] of [
      [x - 60, y - 63],
      [x + 90, y + 57],
    ]) {
      expect(cx).toBeGreaterThanOrEqual(left);
      expect(cy).toBeGreaterThanOrEqual(top);
      expect(cx).toBeLessThanOrEqual(left + width);
      expect(cy).toBeLessThanOrEqual(top + height);
    }
    if (pinned) expect(result.nodes.a.box).toEqual(placement.nodes.a);
    expect({ source, graph, placement }).toEqual(before);
  },
);
