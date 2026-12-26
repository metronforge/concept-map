import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

const commands = [
  ["check"],
  ["run"],
  ["map"],
  ["check", "--all-orders"],
  ["check", "--coverage"],
];

const cases = [
  {
    file: "test/dsl/negative/two-true-outcomes.cmp",
    message:
      ':11:3: scenario "Name one of two", step "Inspect the button": outcomes visible and enabled apply at the same time',
  },
  {
    file: "test/dsl/negative/start-reads-itself.cmp",
    message:
      ':8:5: scenario "Start from the body": thermo.reading reads charles.bodyTemp, which the same start sets',
  },
  {
    file: "test/dsl/negative/set-twice-in-step.cmp",
    message:
      ':11:3: scenario "Reset a pair", step "Reset both": thermo.reading is set twice in one step (a.reading and b.reading)',
  },
  {
    file: "test/dsl/negative/set-twice-in-start.cmp",
    message:
      ':8:5: scenario "Start twice": thermo.reading is set twice in one start',
  },
];

for (const { file, message } of cases)
  test.each(commands)(`${file} fails in %s %s`, (...command) => {
    const result = spawnSync(
      process.execPath,
      ["dist/dsl/cli.js", ...command, file],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(1);
    expect(result.stdout + result.stderr).toContain(file + message);
  });
