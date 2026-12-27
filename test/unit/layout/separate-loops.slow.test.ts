import * as fc from "fast-check";
import { expect, test } from "vitest";
import { programFromSource } from "../../../src/dsl/program.js";
import { runAll, toSourceMap } from "../../../src/dsl/index.js";
import { check, layout } from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { loopCases, loopMap } from "./loop-cases.js";

test("long labelled loops beside another box keep separate ports", async () => {
  const program = programFromSource(`
entity Call { done: boolean = false }
del: Call "Delete"
bot: Call "Agent"
op lookAtTheCallOne(c: Call)
op lookAtTheCallTwo(c: Call)
op fin(c: Call) { effect c.done := true }
scenario "L" {
  view states del bot
  step "a": lookAtTheCallOne(del)
  step "b": lookAtTheCallTwo(del)
  step "c": fin(del)
  step "d": lookAtTheCallOne(bot)
  step "e": lookAtTheCallTwo(bot)
}
`);
  const source = toSourceMap(program, runAll(program));
  const result = await layout(source, dagreEngine);
  expect(check(source, result).hard).toBe(0);
});

test.each([dagreEngine, elkEngine])(
  "loops on the same box never share a segment",
  async (engine) => {
    await fc.assert(
      fc.asyncProperty(loopCases, async (input) => {
        const source = SourceMapSchema.parse(loopMap(input));
        const drawing = await layout(source, engine);
        const shared = check(source, drawing).lines.shared.filter(
          ({ a, b }) => a.startsWith("look") && b.startsWith("look"),
        );
        expect(shared).toEqual([]);
      }),
      { seed: 626, numRuns: 64 },
    );
  },
);
