import { expect } from "vitest";
import { loadProgram, runAll, toSourceMap } from "../../../src/dsl/index.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
import { inOrder, observed } from "./draft-cases.js";

export const run = (
  events: RunEvent[],
  status: RunFile["status"] = "passed",
): RunFile => ({ ...observed(), events: inOrder(events), status });
export function draw(
  model: string,
  recorded: RunFile,
  end: string,
  count: number,
  ok = false,
) {
  const result = makeReplay(
    programFromSource(model, "model.cmp"),
    recorded,
    {},
    "model.cmp",
  );
  expect(result.ok).toBe(ok);
  if (!ok) expect(result.report[0]).toMatch(/^FAIL  /);
  expect(result.source).toBeDefined();
  const p = loadProgram("observed.cmp", (file) =>
    file.endsWith("model.cmp") ? model : result.source!,
  );
  expect(p.scenarios[0].ends).toMatchObject([
    { label: end, conditions: [{ value: true }] },
  ]);
  const traces = runAll(p);
  expect(traces[0].steps).toHaveLength(count);
  const map = toSourceMap(p, traces);
  return { ...result, map, steps: traces[0].steps };
}
