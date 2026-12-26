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

test("Dagre reattaches just the repaired arrow in a shaped lane drawing", async () => {
  const text = `
entity Pizza {}
entity Cook {}
entity Dispatcher {}
entity Courier {}
look Pizza shape rounded color "#b55324"
pizza: Pizza "Pizza"
cook: Cook "Cook"
dispatcher: Dispatcher "Dispatcher"
courier: Courier "Courier"
op bake(p: Pizza) by c: Cook {}
op findCourier(k: Courier) by d: Dispatcher {}
op handOver(p: Pizza, k: Courier) by d: Dispatcher {}
scenario "Deliver one pizza" {
  parallel {
    lane cook { step "Bake the pizza": bake(pizza) by cook }
    lane dispatcher {
      step "Find a courier": findCourier(courier) by dispatcher
      step "Hand over the pizza": handOver(pizza, courier) by dispatcher after "Bake the pizza"
    }
  }
}
`;
  const program = loadProgram("rounded-pizza.cmp", () => text);
  const source = toSourceMap(program, runAll(program));
  const drawing = await layout(source, dagreEngine, { strict: true });
  expect(Object.keys(drawing.edges)).toEqual(Object.keys(source.edges));
  expect(check(source, drawing).lines.boxes).toEqual([]);
});
