import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

const cli = join(process.cwd(), "dist/dsl/cli.js");
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-messages-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

function check(source: string, ...flags: string[]) {
  writeFileSync(join(root, "a.cmp"), source);
  return spawnSync(process.execPath, [cli, "check", ...flags, "a.cmp"], {
    cwd: root,
    encoding: "utf8",
  });
}

const tools = `entity Tool { safe: boolean = true  runs: number = 0  yeses: number = 0 }
a: Tool
b: Tool
c: Tool
rule asked = a.runs <= a.yeses and b.runs <= b.yeses and (c.safe or c.runs <= c.yeses)
op run(t: Tool) { effect t.runs := t.runs + 1 effect t.safe := false }
`;

test("a broken rule shows first what the step has changed", () => {
  const { status, stdout } = check(
    tools + 'scenario "Run" { step "Run c": run(c) }',
  );
  expect(status).toBe(1);
  // The two facts about c used to be behind the dots.
  expect(stdout).toContain(
    "rule broken: asked (c.safe is false; c.runs is 1; a.runs is 0; a.yeses is 0; …)",
  );
});

test("a rule broken at the start keeps the order of its facts", () => {
  const { stdout } = check(
    tools + 'scenario "Run" { start { c.safe = false  c.runs = 1 } }',
  );
  expect(stdout).toContain(
    "asked (c.safe is false; a.runs is 0; a.yeses is 0; b.runs is 0; …)",
  );
});

const race = (wait = "", ends = 'end "First" { d.last == first }') => `
entity Doc { last: Doc? = none }
entity Person {}
d: Doc
first: Doc
second: Doc
ann: Person
bob: Person
op write(o: Doc) by p: Person {
  outcome alone when d.last == none { effect d.last := o }
  outcome over when d.last != none { effect d.last := o }
}
scenario "Two writers" {
  parallel {
    lane ann { step "Ann writes": write(second) by ann }
    lane bob { step "Bob writes": write(first) by bob${wait} }
  }
  ${ends}
}
`;

test("a race without a fitting end offers an end as well as a wait", () => {
  const { status, stdout } = check(race(), "--all-orders");
  expect(status).toBe(1);
  expect(stdout).toContain("no end state reached");
  expect(stdout).toContain(
    '\n      add an end for this result, or "Bob writes" needs after "Ann writes"\n',
  );
  const json = JSON.parse(check(race(), "--all-orders", "--json").stdout);
  expect(json[0].diagnostics[0].data.fix).toMatch(/^add an end .* needs after/);
  const both = race(
    "",
    'end "A" { d.last == first } end "B" { d.last == second }',
  );
  expect(check(both, "--all-orders").status).toBe(0);
});

test("without a wait that helps, only the end is offered", () => {
  const { stdout } = check(
    race("", 'end "None" { d.last == none }'),
    "--all-orders",
  );
  expect(stdout).toContain("\n      add an end for this result\n");
  expect(stdout).not.toContain("needs after");
});

const other = "; one order checked, --all-orders tries the others";

test("plain check says that it ran one of several orders", () => {
  const { status, stdout } = check(race());
  expect(status).toBe(0);
  expect(stdout).toBe(
    `ok    a.cmp: "Two writers" (2 steps) -> First${other}\n`,
  );
  expect(check(race(), "--json").stdout).toBe(
    JSON.stringify([{ file: "a.cmp", diagnostics: [] }], null, 2) + "\n",
  );
});

test("plain check says nothing when no other order is allowed", () => {
  const { stdout } = check(race(' after "Ann writes"'));
  expect(stdout).toBe('ok    a.cmp: "Two writers" (2 steps) -> First\n');
  const lane = 'lane ann { step "One": write(d) by ann }';
  const single = race().replace(
    /parallel \{[^]*?\n {2}\}/,
    `parallel { ${lane} }`,
  );
  expect(check(single.replace("d.last == first", "d.last == d")).stdout).toBe(
    'ok    a.cmp: "Two writers" (1 steps) -> First\n',
  );
});

test("other orders are found after a repeat, in nested lanes and between waits", () => {
  const scenario = (body: string) =>
    `entity P {}\nann: P\nbob: P\nop go(p: P)\nscenario "S" { ${body} }`;
  const go = (label: string, rest = "") => `step "${label}": go(ann)${rest}`;
  const chain = `lane ann { ${go("A")} ${go("C", ' after "B"')} } lane bob { ${go("B", ' after "A"')}`;
  const has = (body: string) => check(scenario(body)).stdout.includes(other);
  expect(
    has(`repeat 2 { ${go("R")} } parallel { ${chain} } } ${go("Z")}`),
  ).toBe(false);
  expect(has(`parallel { ${chain} ${go("D")} } }`)).toBe(true);
  expect(
    has(
      `parallel { lane ann { parallel { lane ann { ${go("A")} } lane bob { ${go("B")} } } } }`,
    ),
  ).toBe(true);
});

test("coverage says next to what a race may still reach that one order ran", () => {
  const ends =
    'end "First" { d.last == first } end "Second" { d.last == second }';
  const source =
    race("", ends).replace(
      "effect d.last := o }\n}",
      "effect d.last := o }\n  outcome never when false\n}\nop close() { outcome shut when true outcome stuck when false }",
    ) +
    'scenario "Alone" { step "Close": close() end "Yes" { true } end "No" { false } }';
  const { status, stdout } = check(source, "--coverage");
  expect(status).toBe(0);
  const one = " (only one order of the lanes ran)";
  expect(stdout).toContain(`unreached outcome write.never${one}\n`);
  expect(stdout).toContain(`unreached end "Second" in "Two writers"${one}\n`);
  expect(stdout).toContain("unreached outcome close.stuck\n");
  expect(stdout).toContain('unreached end "No" in "Alone"\n');
  const [file] = JSON.parse(check(source, "--coverage", "--json").stdout);
  expect(Object.keys(file)).toEqual(["file", "groups"]);
});

test("an unknown icon lists the built-in icons, a typo keeps its suggestion", () => {
  const look = (icon: string) =>
    `entity Machine {}\nm: Machine\nlook Machine icon ${icon}\nop go(m: Machine)\nscenario "S" { step "Go": go(m) }`;
  const { status, stdout } = check(look("gear"), "--drawing");
  expect(status).toBe(1);
  expect(stdout).toContain('unknown icon "gear"\n');
  expect(stdout).toContain(
    'fix: use database, cloud, service, server, script, queue, user, browser, file, message, clock, lock, or declare your own with icon NAME "path"\n',
  );
  const typo = check(look("clok"), "--drawing").stdout;
  expect(typo).toContain('fix: did you mean "clock"?\n');
  expect(typo).not.toContain("database");
});
