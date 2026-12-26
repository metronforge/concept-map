import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { DslModelError } from "../../src/dsl/errors.js";
import { loadProgram } from "../../src/dsl/program.js";

let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-errors-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const cli = join(process.cwd(), "dist/dsl/cli.js");
function command(source: string, ...args: string[]) {
  writeFileSync(join(root, "a.cmp"), source);
  return spawnSync(process.execPath, [cli, ...args, "a.cmp"], {
    cwd: root,
    encoding: "utf8",
  });
}

const wrong = `entity Lamp {
  level: number = "high"
}
op dim(l: Lamp) {
  requires half(l) > 1
  effect l.level := low
}
define half(l: Lamp) = l.levle / 2
lamp: Lamp
scenario "Dim" {
  repeat 2 {
    step "Dim": dim(lmap)
  }
  end "Dimmed" { lamp.level }
}
`;
const messages = [
  'a.cmp:2:19: Lamp.level must be a number, got "high"',
  'a.cmp:6:21: unknown name "low"',
  'a.cmp:8:24: Lamp has no property "levle"',
  '      fix: did you mean "level"?',
  'a.cmp:12:21: scenario "Dim", step "Dim": unknown name "lmap"',
  '      fix: did you mean "lamp"?',
  'a.cmp:14:18: scenario "Dim": lamp.level is not true or false',
];

// The caller of the wrong definition and the second repeat add nothing.
test.each([[["check"]], [["check", "--all-orders"]]])(
  "%j prints all wrong types from top to bottom, each once",
  (args) => {
    const { status, stdout } = command(wrong, ...args);
    expect(status).toBe(1);
    expect(stdout).toBe(
      messages
        .map((line) => `${line.startsWith(" ") ? "" : "FAIL  "}${line}\n`)
        .join(""),
    );
  },
);

test("other commands print the same list as errors", () => {
  const { status, stdout, stderr } = command(wrong, "map");
  expect(status).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toBe(messages.map((line) => `${line}\n`).join(""));
});

test("a long list is cut", () => {
  const rules = Array.from({ length: 23 }, (_, i) => `rule r${i} = ${i}\n`);
  const lines = command(rules.join(""), "check").stdout.trimEnd().split("\n");
  expect(lines).toHaveLength(21);
  expect(lines[20]).toBe("FAIL  and 3 more errors");
});

test("a failed scenario does not hide the next ones", () => {
  const { status, stdout } = command(
    `entity Door { open: boolean = false }
op pass(d: Door) { requires d.open }
door: Door
scenario "Closed" { step "Pass": pass(door) step "Again": pass(door) }
scenario "Open" { start { door.open = true } step "Pass": pass(door) }
scenario "Stuck" { end "Opened" { door.open } }
`,
    "check",
  );
  expect(status).toBe(1);
  expect(stdout.trimEnd().split("\n")).toEqual([
    'FAIL  a.cmp:4:21: scenario "Closed", step "Pass": precondition failed: d.open (door.open is false)',
    'ok    a.cmp: "Open" (1 steps)',
    'FAIL  a.cmp:6:1: scenario "Stuck": no end state reached (declared: "Opened") (door.open is false)',
  ]);
});

test("the thrown error carries the others, grouped by file", () => {
  const files: Record<string, string> = {
    "main.cmp": 'use "shared.cmp"\nrule a = 1',
    "shared.cmp": "rule b = 2\nrule c = 3",
  };
  try {
    loadProgram("main.cmp", (path) => files[path]!);
    expect.unreachable();
  } catch (error) {
    if (!(error instanceof DslModelError)) throw error;
    expect([error, ...error.others!].map((e) => e.message)).toEqual([
      "shared.cmp:1:10: 2 is not true or false",
      "shared.cmp:2:10: 3 is not true or false",
      "main.cmp:2:10: 1 is not true or false",
    ]);
  }
});

test.each([["check"], ["check", "--all-orders"]])(
  "%j keeps an unknown performer with the other independent errors",
  (...args) => {
    const { status, stdout } = command(
      `entity Order { paid: boolean = false }
entity Shop {}
order: Order
shop: Shop
op pay(o: Order) by s: Shop { effect o.paid := true }
scenario "S" {
  step "P": pay(ordr) by shp
  step "Q": pay(shop) by shop
  end "E" { order.paid == 3 }
}
`,
      ...args,
    );
    expect(status).toBe(1);
    expect(stdout.trimEnd().split("\n")).toEqual([
      'FAIL  a.cmp:7:17: scenario "S", step "P": unknown name "ordr"',
      '      fix: did you mean "order"?',
      'FAIL  a.cmp:7:26: scenario "S", step "P": unknown name "shp"',
      '      fix: did you mean "shop"?',
      'FAIL  a.cmp:8:17: scenario "S", step "Q": argument "o" of pay must be a Order, got shop',
      'FAIL  a.cmp:9:13: scenario "S": order.paid can never equal 3',
    ]);
  },
);
