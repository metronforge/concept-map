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

import type { ResolvedMap } from "../../src/schema";
import { derive } from "../../src/model/frame";

function expectArrowNumbers(drawing: ResolvedMap) {
  for (const [scenario, story] of drawing.scenarios.entries()) {
    const whole = derive(drawing, { scenario, step: 0, mode: "all" });
    const used = new Set<string>();
    for (const [step, item] of story.steps.entries()) {
      const current = derive(drawing, { scenario, step, mode: "step" });
      for (const edge of item.edges) {
        const repeat = used.has(edge);
        const at = repeat
          ? story.repeatBadges?.find(
              (badge) => badge.edge === edge && badge.step === item.id,
            )?.at
          : drawing.edges[edge].badge;
        expect(at, `${story.id}/${item.id}/${edge}`).toBeDefined();
        if (!at) continue;
        const number = { x: at[0], y: at[1], n: step + 1, current: false };
        expect(whole.badges).toContainEqual(number);
        if (repeat)
          expect(current.badges).toContainEqual({ ...number, current: true });
        used.add(edge);
      }
    }
  }
}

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
      expectArrowNumbers(drawing);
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
