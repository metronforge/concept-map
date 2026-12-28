import { createHash } from "node:crypto";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { loadProgram, runAll, toSourceMap } from "../../../src/dsl/index.js";
import { programFromSource } from "../../../src/dsl/program.js";
import type { RunFile } from "../../../src/schema/playwright-run.js";
import { eventProcess } from "./event-process/process.js";
import { actions, events, observed } from "./replay-generators.js";
import { inOrder, visit } from "./draft-cases.js";
import { run } from "./replay-drawing.js";

function changes(original: RunFile, at: number) {
  const list = original.events;
  const i = at % list.length,
    j = (i + 1) % list.length;
  const swapped = [...list];
  [swapped[i], swapped[j]] = [list[j], list[i]];
  const replacement = list.with(i, visit("click", "Replacement"));
  return [
    original,
    { ...original, events: list.toSpliced(i, 1) },
    { ...original, events: inOrder(swapped) },
    { ...original, events: inOrder(replacement) },
    {
      ...original,
      status: "failed" as const,
      events: list.with(i, { ...list[i], failed: true }),
    },
  ];
}

function cases(original: RunFile, at: number, draft: boolean) {
  const model = draft ? makeDraft(original) : eventProcess(original);
  const steps = programFromSource(model).scenarios[0].steps;
  const op = steps[at % steps.length].op;
  const guarded = model
    .split("\n")
    .map((line) => {
      if (!line.startsWith("op " + op + "(")) return line;
      return draft ? line + " requires false" : line + " { requires false }";
    })
    .join("\n");
  return [
    ...changes(original, at).map((recorded) => ({ model, recorded })),
    { model: guarded, recorded: original },
  ];
}

const inputs = fc.tuple(
  events.filter((list) => list.length > 1),
  actions,
  fc.nat(),
);

test("changed runs keep the original reports and every replay file draws", () => {
  const generated = fc.sample(inputs, { seed: 649, numRuns: 48 });
  const results = generated.flatMap(([list, rows, at]) =>
    [...cases(run(list), at, true), ...cases(observed(rows), at, false)].map(
      ({ model, recorded }) => {
        const program = programFromSource(model, "process.cmp");
        return { model, ...makeReplay(program, recorded, {}, "process.cmp") };
      },
    ),
  );
  // Snapshot of all 576 ordered verdicts and report lines on de66f03.
  const reports = results.map(({ ok, report }) => [ok, report]);
  expect(
    createHash("sha256").update(JSON.stringify(reports)).digest("hex"),
  ).toBe("da494041b35a03066e6a630fb9315ea95a2efec7d3dd8b4ea658c5e04973e068");
  for (const { model, source, report } of results) {
    if (!source) {
      expect(report[0]).toMatch(/no link|ambiguous/);
      continue;
    }
    const program = loadProgram("run.cmp", (file) =>
      file.endsWith("process.cmp") ? model : source,
    );
    expect(toSourceMap(program, runAll(program)).scenarios).toHaveLength(1);
  }
});
