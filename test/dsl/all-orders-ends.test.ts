import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { checkAllOrders } from "../../src/dsl/cli/all-orders-command.js";
import { CheckOutput } from "../../src/dsl/cli/diagnostics.js";

let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-ends-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

/** Runs the command's own function, so that a test can lower the limit. */
function check(source: string, json = false, budget?: number) {
  const file = join(root, "a.cmp");
  writeFileSync(file, source);
  const lines: string[] = [];
  const log = vi.spyOn(console, "log").mockImplementation((line: string) => {
    lines.push(line.replaceAll(file, "a.cmp"));
  });
  try {
    const output = new CheckOutput(json);
    const status = checkAllOrders([file], output, budget);
    output.finish();
    return { status, stdout: lines.join("\n") };
  } finally {
    log.mockRestore();
  }
}

const lamp = `entity Lamp { lit: boolean = false }
a: Lamp
b: Lamp
op on(l: Lamp) { effect l.lit := true }
op off(l: Lamp) { effect l.lit := false }
op glow(l: Lamp) { requires l.lit }
`;
const race = (ends: string, second = "off(a)", name = "Race") =>
  `scenario "${name}" {
  parallel {
    lane a { step "First": on(a) }
    lane b { step "Second": ${second} }
  }
${ends}
}
`;
const reached = '  end "Lit" { a.lit }\n  end "Dark" { not a.lit }';

test("every unreachable end is an error on its own line and later scenarios still run", () => {
  const ends = `${reached}\n  end "Both" { b.lit }\n  end "Never" { false }`;
  const source = lamp + race(ends) + race(reached, "off(a)", "Next");
  expect(check(source)).toEqual({
    status: 1,
    stdout: [
      'FAIL  a.cmp:14:3: scenario "Race": no order ends at "Both"',
      'FAIL  a.cmp:15:3: scenario "Race": no order ends at "Never"',
      'ok    a.cmp: "Next": all orders checked (5 states); different ends: "Dark", "Lit"',
    ].join("\n"),
  });
});

test("an end behind a wider one is unreachable", () => {
  const { status, stdout } = check(
    lamp + race('  end "Any" { true }\n  end "Lit" { a.lit }'),
  );
  expect(status).toBe(1);
  expect(stdout).toBe(
    'FAIL  a.cmp:13:3: scenario "Race": no order ends at "Lit"',
  );
});

test("an unreachable end is found when a reached end has the same label", () => {
  const { status, stdout } = check(
    lamp + race(`${reached}\n  end "Lit" { b.lit }`),
  );
  expect(status).toBe(1);
  expect(stdout).toBe(
    'FAIL  a.cmp:14:3: scenario "Race": no order ends at "Lit"',
  );
});

test("two reached ends with one label are listed once", () => {
  const { status, stdout } = check(lamp + race(reached.replace("Dark", "Lit")));
  expect(status).toBe(0);
  expect(stdout).toMatch(/; end: "Lit"$/);
});

test("an incomplete check is an error that does not mention ends", () => {
  const source = lamp + race(`${reached}\n  end "Never" { false }`);
  expect(check(source, false, 4)).toEqual({
    status: 1,
    stdout:
      'FAIL  a.cmp:7:1: scenario "Race": not all orders checked (4 states)',
  });
  // Five states are all there are, so the same limit plus one is enough.
  expect(check(source, false, 5).stdout).toBe(
    'FAIL  a.cmp:14:3: scenario "Race": no order ends at "Never"',
  );
});

test("a violation is reported alone, also when the check would be incomplete", () => {
  const source =
    lamp + race('  end "Lit" { a.lit }\n  end "Never" { false }', "glow(a)");
  for (const budget of [undefined, 2]) {
    const { status, stdout } = check(source, false, budget);
    expect(status).toBe(1);
    expect(stdout).toContain("precondition failed: l.lit");
    expect(stdout).toContain('order: "Second"');
    expect(stdout).not.toMatch(/no order ends|not all orders/);
  }
});

test("JSON has the same errors with codes and positions", () => {
  const source = lamp + race(`${reached}\n  end "Never" { false }`);
  const diagnostics = (budget?: number) => {
    const { status, stdout } = check(source, true, budget);
    expect(status).toBe(1);
    const [file] = JSON.parse(stdout);
    return file.diagnostics;
  };
  expect(diagnostics()).toEqual([
    {
      range: {
        start: { line: 13, character: 2 },
        end: { line: 13, character: 2 },
      },
      severity: 1,
      source: "concept-map",
      code: "unreachable-end",
      message: 'no order ends at "Never"',
      data: { kind: "scenario", scenario: "Race" },
    },
  ]);
  expect(diagnostics(4)).toMatchObject([
    {
      range: { start: { line: 6, character: 0 } },
      code: "orders-incomplete",
      message: "not all orders checked (4 states)",
      data: { kind: "scenario", scenario: "Race" },
    },
  ]);
});

const negative = "test/dsl/negative/all-orders";
test.each(["unreachable-end", "orders-incomplete"])(
  "plain check accepts %s.cmp and --all-orders rejects it",
  (name) => {
    const file = `${negative}/${name}.cmp`;
    const command = (...flags: string[]) =>
      spawnSync(
        process.execPath,
        ["dist/dsl/cli.js", "check", ...flags, file],
        {
          encoding: "utf8",
        },
      );
    expect(command().status).toBe(0);
    const all = command("--all-orders");
    expect(all.status, all.stderr).toBe(1);
    const expected = /^\/\/ expect-error: (.+)$/m.exec(
      readFileSync(file, "utf8"),
    )?.[1];
    expect(expected).toBeTruthy();
    expect(all.stdout.trimEnd().endsWith(`: ${expected}`)).toBe(true);
  },
);

test("every example passes in all orders", () => {
  const examples = "examples/dsl/corpus";
  const files = readdirSync(examples)
    .filter((name) => name.endsWith(".cmp"))
    .map((name) => join(examples, name));
  const { status, stdout } = spawnSync(
    process.execPath,
    ["dist/dsl/cli.js", "check", "--all-orders", ...files],
    { encoding: "utf8" },
  );
  expect(status, stdout).toBe(0);
});
