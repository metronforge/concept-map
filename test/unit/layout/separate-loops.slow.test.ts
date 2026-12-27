import * as fc from "fast-check";
import { expect, test } from "vitest";
import { programFromSource } from "../../../src/dsl/program.js";
import { runAll, toSourceMap } from "../../../src/dsl/index.js";
import { check, layout } from "../../../src/layout/index.js";
import { polylines } from "../../../src/layout/stages/paths.js";
import { arrowheadSize } from "../../../src/schema/arrowhead.js";
import { SourceMapSchema, type ResolvedMap } from "../../../src/schema.js";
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
  const loops = Object.values(result.edges).filter(
    ({ from, to }) => from === to,
  );
  const [first, second] = loops.filter(({ from }) => from === loops[0].from);
  const a = polylines(first.path, true)[0].at(-1)!;
  const b = polylines(second.path, true)[0].at(-1)!;
  expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(
    arrowheadSize,
  );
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
        expectSeparatedHeads(drawing);
      }),
      { seed: 626, numRuns: 64 },
    );
  },
);

function expectSeparatedHeads(drawing: ResolvedMap) {
  const sides = new Map<string, { ports: number[]; length: number }>();
  for (const { from, to, path } of Object.values(drawing.edges)) {
    if (from !== to) continue;
    const points = polylines(path, true)[0];
    const end = points.at(-1)!;
    const previous = points.at(-2)!;
    const across = end[0] === previous[0] ? 0 : 1;
    const outward = across === 0 ? 1 : 0;
    if (end[across] !== previous[across]) continue;
    const side = `${from}:${outward}:${Math.sign(previous[outward] - end[outward])}`;
    const node = drawing.nodes[from];
    const group = sides.get(side) ?? {
      ports: [],
      length: node.box[across + 2],
    };
    group.ports.push(end[across]);
    sides.set(side, group);
  }
  for (const { ports, length } of sides.values()) {
    if (ports.length < 2) continue;
    const pitch = Math.min(
      arrowheadSize,
      (length / 3 - arrowheadSize / 2) / (ports.length - 1),
    );
    ports.sort((a, b) => a - b);
    for (let i = 1; i < ports.length; i++)
      expect(ports[i] - ports[i - 1]).toBeGreaterThanOrEqual(pitch - 0.001);
  }
}
