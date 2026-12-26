import { expect, test, vi } from "vitest";
import { toSourceMap } from "../../src/dsl/adapter.js";
import { CheckOutput } from "../../src/dsl/cli/diagnostics.js";
import { namedDefects } from "../../src/dsl/cli/drawing-defects.js";
import { drawingNames } from "../../src/dsl/cli/drawing-names.js";
import { checkDrawing } from "../../src/dsl/cli/map-file.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import {
  check,
  describeDefects,
  layout,
  type LayoutReport,
} from "../../src/layout/index.js";
import type { ResolvedMap } from "../../src/schema.js";

/** Puts the box of the shop on the box of the customer after layout. */
let spoil = false;
vi.mock("../../src/layout/index.js", async (original) => {
  const real = await original<typeof import("../../src/layout/index.js")>();
  return {
    ...real,
    layout: async (...args: Parameters<typeof real.layout>) => {
      const map: ResolvedMap = await real.layout(...args);
      if (spoil) map.nodes["the-shop"]!.box = [...map.nodes["ann"]!.box];
      return map;
    },
  };
});

const source = `entity Person {}
entity Shop { open: boolean = true }
ann: Person "Ann node:x"
the_shop: Shop "Corner shop"
bob: Person
op buy(s: Shop) by p: Person {
  outcome done when s.open { effect s.open := false }
  outcome closed when not s.open
}
scenario "Buy" {
  parallel {
    lane ann { step "Ann buys": buy(the_shop) by ann }
    lane bob {
      step "Bob waits": buy(the_shop) by bob
      step "Bob tries again": buy(the_shop) by bob
    }
  }
}
`;

function prepared(text = source) {
  const program = programFromSource(text, "shop.cmp");
  const map = toSourceMap(program, runAll(program), "shop");
  return { program, map, names: drawingNames(program, map) };
}

const contact = (a: string, b: string) => ({
  a,
  b,
  band: "defect" as const,
  gap: -0.5,
});

async function report(change: (report: LayoutReport) => void) {
  const { map, names } = prepared();
  const clean = check(map, await layout(map, dagreEngine));
  change(clean);
  return namedDefects(clean, names, describeDefects).map(
    ({ message, span }) => [span && `${span.line}:${span.column}`, message],
  );
}

test("a defect names boxes, arrows and steps and where the file has them", async () => {
  expect(Object.keys(prepared().map.edges)).toEqual(["buy-done", "buy-closed"]);
  expect(
    await report((r) => {
      r.labels.lines = [contact("label:buy-done", "line:buy-closed")];
      r.steps.boxes = [
        contact("node:ann", "step:buy-done"),
        contact("node:bob", "repeat:0:bob-tries-again"),
      ];
      r.lines.boxes = [contact("node:the-shop", "line:buy-closed")];
      r.lines.shared = [{ a: "buy-done", b: "buy-closed", length: 2 }];
      r.overlaps = [{ pair: ["ann", "the-shop"], box: [0, 0, 3, 4] }];
      r.routes = [
        { edge: "buy-done", kind: "penetrates", node: "ann", depth: 1 },
        { edge: "buy-done", kind: "detached", end: "from", gap: 1 },
      ];
      r.viewport = ["lane:bob"];
    }),
  ).toEqual([
    [
      "12:16",
      'a line crosses an arrow label: arrow "buy / done" of step "Ann buys" and arrow "buy / closed" of step "Bob waits" at shop.cmp:14:7 (0.5 em)',
    ],
    [
      "12:16",
      'a step number covers a box: box "Ann node:x" at shop.cmp:3:1 and step "Ann buys" (0.5 em)',
    ],
    [
      "15:7",
      'a step number covers a box: box "bob" at shop.cmp:5:1 and step "Bob tries again" (0.5 em)',
    ],
    [
      "14:7",
      'a line passes over a box: box "Corner shop" at shop.cmp:4:1 and arrow "buy / closed" of step "Bob waits" (0.5 em)',
    ],
    [
      "3:1",
      'boxes overlap: "Ann node:x" and "Corner shop" at shop.cmp:4:1 (3 × 4)',
    ],
    [
      "12:16",
      'arrow "buy / done" of step "Ann buys" runs 1 em inside box "Ann node:x" at shop.cmp:3:1',
    ],
    [
      "12:16",
      'arrow "buy / done" of step "Ann buys" ends 1 em from its from box',
    ],
    [
      "12:16",
      'arrows share a segment: "buy / done" of step "Ann buys" and "buy / closed" of step "Bob waits" at shop.cmp:14:7 (2 em)',
    ],
    [undefined, 'outside viewport: lane "bob"'],
  ]);
});

test("a box of the states view has the place of the step that first shows it", () => {
  const { names } = prepared(
    source.replace(
      'scenario "Buy" {',
      'scenario "Buy" {\n  view states the_shop',
    ),
  );
  expect(names("node:the-shop-open")).toMatchObject({
    text: 'box "Corner shop: open"',
    span: { line: 10 },
  });
  expect(names("node:the-shop-not-open")).toMatchObject({
    text: 'box "Corner shop: not open"',
    span: { line: 13 },
  });
});

test("the drawing check of a process prints these names and places", async () => {
  const { program, map } = prepared();
  const lines: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((line) => {
    lines.push(line);
  });
  const json = new CheckOutput(true);
  spoil = true;
  try {
    expect(
      await checkDrawing("shop.cmp", program, map, new CheckOutput(false)),
    ).toBe(false);
    await checkDrawing("shop.cmp", program, map, json);
    json.finish();
  } finally {
    spoil = false;
    log.mockRestore();
  }
  const text = 'boxes overlap: "Corner shop" and "Ann node:x" at shop.cmp:3:1';
  const printed = lines.slice(0, -1);
  expect(printed[0]).toMatch(/^FAIL {2}shop\.cmp:\d+:\d+: /);
  expect(printed.some((line) => line.includes(`shop.cmp:4:1: ${text}`))).toBe(
    true,
  );
  expect(printed.join("\n")).not.toContain("the-shop");
  const [{ file, diagnostics }] = JSON.parse(lines.at(-1)!);
  expect(file).toBe("shop.cmp");
  const overlap = diagnostics.find(({ message }: { message: string }) =>
    message.startsWith(text),
  );
  expect(overlap).toMatchObject({
    code: "drawing-defect",
    severity: 1,
    range: { start: { line: 3, character: 0 } },
    data: { kind: "model" },
  });
});

test("a refused hint gives bare arrow ids and lane paths", () => {
  const { names } = prepared();
  expect(names("buy-done").text).toBe('arrow "buy / done" of step "Ann buys"');
  expect(names("lanes.ann").text).toBe('lane "Ann node:x"');
});
