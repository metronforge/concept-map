import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { loadProgram, runAll, toSourceMap } from "../../src/dsl/index.js";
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
