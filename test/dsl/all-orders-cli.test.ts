import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const directory = "examples/dsl/corpus";
const command = (flags: string[], file: string) =>
  spawnSync(process.execPath, ["dist/dsl/cli.js", "check", ...flags, file], {
    encoding: "utf8",
  });

const race = `
entity Cook { ready: boolean = false }
first: Cook
second: Cook
op warm(c: Cook) { effect c.ready := true }
op serve(c: Cook) { requires c.ready }
scenario "Order" {
  parallel {
    lane first { step "Warm": warm(first) }
    lane second { step "Serve": serve(first) }
  }
  end "Served" { first.ready }
}
`;

function withFile(source: string, run: (file: string) => void): void {
  const directory = mkdtempSync(join(tmpdir(), "cmap-all-orders-"));
  try {
    const file = join(directory, "program.cmp");
    writeFileSync(file, source);
    run(file);
  } finally {
    rmSync(directory, { force: true, recursive: true });
  }
}

test("reports the shortest race and a verified after clause", () => {
  withFile(race, (file) => {
    const today = command([], file);
    expect(today.status, today.stdout + today.stderr).toBe(0);
    const all = command(["--all-orders"], file);
    expect(all.status, all.stdout + all.stderr).toBe(1);
    expect(all.stdout).toContain("precondition failed: c.ready");
    expect(all.stdout).toContain('order: "Serve"');
    expect(all.stdout).toContain('"Serve" needs after "Warm"');
  });
});

test("the kitchen scenario succeeds in every permitted order", () => {
  const result = command(["--all-orders"], join(directory, "kitchen.cmp"));
  expect(result.status, result.stdout + result.stderr).toBe(0);
  expect(result.stdout).toContain('"Dinner"');
  expect(result.stdout).toContain("all orders checked");
});

test("reports different declared ends without failing", () => {
  const source = race
    .replace("requires c.ready", "effect c.ready := false")
    .replace(
      'end "Served" { first.ready }',
      'end "Warm" { first.ready } end "Cold" { not first.ready }',
    );
  withFile(source, (file) => {
    const result = command(["--all-orders"], file);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('different ends: "Cold", "Warm"');
  });
});

test("the state limit is deterministic and incomplete work exits zero", () => {
  const names = Array.from({ length: 16 }, (_, index) => `actor${index}`);
  withFile(
    `
entity Actor {}
${names.map((name) => `${name}: Actor`).join("\n")}
op act()
scenario "Independent" {
  parallel {
    ${names.map((name) => `lane ${name} { step "${name}": act() }`).join("\n")}
  }
  end "Done" { true }
}`,
    (file) => {
      const result = command(["--all-orders"], file);
      expect(result.status, result.stdout + result.stderr).toBe(0);
      expect(result.stdout).toContain("not all orders checked (50000 states)");
    },
  );
});
