import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { loadProgram, runAll, toSourceMap } from "../../src/dsl/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { check, layout } from "../../src/layout/index.js";

const kitchenProgram = () =>
  loadProgram("examples/dsl/corpus/kitchen.cmp", (path) =>
    readFileSync(path, "utf8"),
  );

test("the kitchen lane drawing has no box obstruction with ELK", async () => {
  const program = kitchenProgram();
  const source = toSourceMap(program, runAll(program));
  const drawing = await layout(source, elkEngine);
  expect(check(source, drawing).lines.boxes).toEqual([]);
  expect(drawing.edges["serve-2"]).toMatchObject({
    from: "anna",
    to: "potatoes",
  });
});

test("Dagre routes the kitchen handover around the steak without a placement hint", async () => {
  const program = kitchenProgram();
  const source = toSourceMap(program, runAll(program));
  const drawing = await layout(source, dagreEngine, { strict: true });
  const report = check(source, drawing);
  expect(report.hard).toBe(0);
  expect(report.crossings.count).toBe(0);
  expect(await layout(source, dagreEngine)).toEqual(drawing);
});
