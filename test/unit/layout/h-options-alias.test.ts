import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
import type { LayoutEngine, LayoutOptions } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

test("an awaited engine cannot turn off the declared final drawing check", async () => {
  const source = exactSource();
  delete source.layout;
  const options: LayoutOptions = { strict: true };
  const engine: LayoutEngine = {
    async layout(graph) {
      options.strict = false;
      return {
        nodes: Object.fromEntries(
          graph.nodes.map(({ id, width, height }) => [
            id,
            [0, 0, width, height],
          ]),
        ),
        edges: {},
        lanes: {},
      };
    },
  };
  await expect(layout(source, engine, options)).rejects.toThrow("hard defects");
});

test("a callback cannot add an unrequested width revision after placement began", async () => {
  const source = exactSource();
  source.nodes.a.label =
    "A long label makes the drawing need a requested width refinement";
  delete source.layout;
  const options: LayoutOptions = { intent: false };
  let attempts = 0;
  const engine: LayoutEngine = {
    async layout(graph) {
      attempts++;
      options.widthEm = 20;
      return {
        nodes: Object.fromEntries(
          graph.nodes.map(({ id, width, height }, i) => [
            id,
            [i * 250, i * 120, width, height],
          ]),
        ),
        edges: {},
        lanes: {},
      };
    },
  };
  const drawing = await layout(source, engine, options);
  expect(attempts).toBe(1);
  expect(drawing.nodes.a.box[2]).toBeGreaterThan(200);
});

test.each([false, true])(
  "an engine owns neither authored hints nor measured dimensions (large map %s)",
  async (large) => {
    const source = exactSource(true);
    const relation = source.layout!.hints[3]!;
    if (relation.kind !== "relation") throw new Error("Expected a relation");
    source.layout!.hints = [{ ...relation, gap: 32, exact: true }];
    if (large) {
      for (let i = 0; i < 11; i++)
        source.nodes[`u${i}`] = { label: `Extra ${i}`, layer: "main" };
    }
    const engine: LayoutEngine = {
      async layout(graph) {
        const result = {
          nodes: Object.fromEntries(
            graph.nodes.map(({ id, width, height }, i) => [
              id,
              [i * 240, i * 120, width, height],
            ]),
          ),
          edges: {},
          lanes: {},
        } satisfies Awaited<ReturnType<LayoutEngine["layout"]>>;
        const raw = source.layout!.hints[0]!;
        if (raw.kind === "relation") raw.gap = 800;
        source.nodes.a.label = "Different authored text";
        graph.nodes[0]!.width = 500;
        return result;
      },
    };
    const drawing = await layout(source, engine, { intent: false });
    const [left, , width] = drawing.nodes.a.box;
    expect(width).toBe(60);
    expect(drawing.nodes.a.label).toBe("A");
    expect(drawing.nodes.m.box[0] - left - width).toBe(32);
    expect(drawing.layout!.hints[0]).toMatchObject({ gap: 32, exact: true });
  },
);
