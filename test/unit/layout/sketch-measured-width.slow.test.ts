import { expect, test, vi } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { layout, measureLabel } from "../../../src/layout/index.js";
import * as sketch from "../../../src/layout/relations/check-sketch-minimum.js";

test.each([dagreEngine, elkEngine])(
  "$name late sketch retains the current width pass attachments",
  async (engine) => {
    const source = sketchSource(
      bookMaps().find(({ id }) => id === "2-4")!.manual,
    );
    const requests: Record<string, [number, number]>[] = [];
    const measuredEngine = {
      ...engine,
      async place(input: Parameters<typeof engine.place>[0]) {
        requests.push(
          Object.fromEntries(
            input.nodes.map(({ id, width, height }) => [id, [width, height]]),
          ),
        );
        return engine.place(input);
      },
    };
    const bind = vi.spyOn(sketch, "prepareSketchMinimum");
    try {
      await layout(source, measuredEngine);
      const [[natural]] = bind.mock.calls;
      const naturalModel = natural.compiled.model;
      expect(natural.budget.snapshot().closed).toBe(true);
      const widthEm = 30;
      const wrappedMeasure: typeof measureLabel = (text, style) =>
        measureLabel(text, style);
      for (const options of [
        { widthEm },
        { widthEm, measureLabel: wrappedMeasure },
      ]) {
        bind.mockClear();
        requests.length = 0;
        const drawing = await layout(source, measuredEngine, options);
        expect(requests).toHaveLength(2);
        const [first, current] = requests;
        expect(current).not.toEqual(first);
        // The actual measurement sample sent to the engine is the expected
        // attachment geometry. A passing drawing check alone cannot show this.
        expect(
          Object.fromEntries(
            Object.entries(drawing.nodes).map(([id, { box }]) => [
              id,
              box.slice(2),
            ]),
          ),
        ).toEqual(current);
        for (const [authority] of bind.mock.calls) {
          const { model, measurement } = authority.compiled;
          expect(model).not.toBe(naturalModel);
          expect(
            Object.fromEntries(
              measurement.nodes.map(({ id, attachment }) => [id, attachment]),
            ),
          ).toEqual(current);
        }
      }
    } finally {
      bind.mockRestore();
    }
  },
);
