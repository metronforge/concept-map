import { expect, test } from "vitest";
import agent from "../../examples/agent/map.json" with { type: "json" };
import { SourceMapSchema } from "../../src/schema";
import { viewport } from "../../src/schema/viewport";
import {
  check,
  checkNodeText,
  layout,
  layoutNarrow,
  validateReferences,
} from "../../src/layout/index";
import { estimateNodeText } from "../../src/layout/stages/estimate-node-text";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";

const source = SourceMapSchema.parse(agent);

test("the agent retries only the failed part and uses every arrow", () => {
  validateReferences(source);
  const paths = source.scenarios.map((s) =>
    s.flow!.flatMap((h) => h.edge ?? []),
  );
  expect(paths.map((path) => path.join(" "))).toEqual([
    "read plan ask allowed result pass",
    "read plan ask blocked ask allowed result pass",
    "read plan ask allowed result retry plan ask allowed result pass",
  ]);
  expect(new Set(paths.flat())).toEqual(new Set(Object.keys(source.edges)));
});

for (const [name, engine] of [
  ["Dagre", dagreEngine],
  ["ELK", elkEngine],
] as const)
  test.each([undefined, 39, 22.5])(
    `agent with ${name} at %s em`,
    async (width) => {
      const drawing =
        width === 22.5
          ? await layoutNarrow(source, engine, width)
          : await layout(source, engine, { widthEm: width });
      expect(drawing).toBeDefined();
      if (!drawing) throw new Error("No narrow drawing");
      const size = width
        ? Math.max(10.5, viewport(drawing.viewBox)[2] / width)
        : 10.5;
      expect(check(source, drawing, { textSize: size }).hard).toBe(0);
      expect(
        checkNodeText(source, drawing, (variant) =>
          estimateNodeText(drawing, variant, size),
        ),
      ).toEqual([]);
    },
  );
