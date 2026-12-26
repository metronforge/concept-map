import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  existsSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

const cli = join(process.cwd(), "dist/dsl/cli.js");
const login = readFileSync("examples/dsl/corpus/login-form.cmp", "utf8");
const library = readFileSync("examples/dsl/stdlib/playwright.cmp", "utf8");
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-drawing-"));
  writeFileSync(join(root, "crossed.cmp"), crossed);
  writeFileSync(join(root, "library.cmp"), library);
  writeFileSync(
    join(root, "login.cmp"),
    login.replace(/use ".*"/, 'use "library.cmp"'),
  );
});
afterAll(() => rmSync(root, { recursive: true, force: true }));
const command = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });

// Handing the pizza over draws an arrow past the courier to the pizza.
const crossed = `entity Pizza { ready: boolean = false }
entity Cook {}
entity Dispatcher {}
entity Courier {}
pizza: Pizza "Pizza"
cook: Cook "Cook"
dispatcher: Dispatcher "Dispatcher"
courier: Courier "Courier"
op bake(p: Pizza) by c: Cook { effect p.ready := true }
op findCourier(k: Courier) by d: Dispatcher {}
op handOver(p: Pizza, k: Courier) by d: Dispatcher {}
scenario "Deliver" {
  parallel {
    lane cook { step "Bake": bake(pizza) by cook }
    lane dispatcher {
      step "Find": findCourier(courier) by dispatcher
      step "Hand over": handOver(pizza, courier) by dispatcher after "Bake"
    }
  }
}
`;
const defect = /a line passes over a box: node:courier and line:handover/;

test("--drawing reports a defect that the run cannot see", () => {
  expect(command("check", "crossed.cmp").status).toBe(0);
  const { status, stdout } = command("check", "--drawing", "crossed.cmp");
  expect(status).toBe(1);
  expect(stdout).toMatch(/^ok {4}crossed\.cmp: "Deliver"/);
  expect(stdout).toMatch(/\nFAIL {2}crossed\.cmp: /);
  expect(stdout).toMatch(defect);
});

test("--drawing passes a clean map and has nothing to draw in a library", () => {
  const { status, stdout } = command(
    "check",
    "--drawing",
    "login.cmp",
    "library.cmp",
  );
  expect(status).toBe(0);
  expect(stdout).toContain(
    "ok    login.cmp: drawing, 4 nodes, 3 arrows, 1 scenario\n",
  );
  expect(stdout).toContain("ok    library.cmp: no scenarios\n");
});

test("a failed scenario is reported without a drawing", () => {
  writeFileSync(
    join(root, "failed.cmp"),
    crossed.replace("{ effect p.ready", "{ requires p.ready effect p.ready"),
  );
  const { status, stdout } = command("check", "--drawing", "failed.cmp");
  expect(status).toBe(1);
  expect(stdout).toContain("precondition failed");
  expect(stdout).not.toMatch(defect);
});

test("--json names the defect with its code", () => {
  const { status, stdout } = command(
    "check",
    "--drawing",
    "--json",
    "crossed.cmp",
  );
  expect(status).toBe(1);
  const [{ file, diagnostics }] = JSON.parse(stdout);
  expect(file).toBe("crossed.cmp");
  expect(diagnostics[0].code).toBe("drawing-defect");
  expect(diagnostics[0].message).toMatch(defect);
});

test.each(["--coverage", "--all-orders"])("--drawing excludes %s", (flag) => {
  const { status, stderr } = command("check", "--drawing", flag, "login.cmp");
  expect(status).toBe(2);
  expect(stderr).toContain("choose one of");
});

test("preview warns about a defect and still writes the page", () => {
  const { status, stdout, stderr } = command("preview", "crossed.cmp");
  expect(status).toBe(0);
  expect(stdout).toBe("wrote crossed.html\n");
  expect(stderr).toMatch(/^warning: a line passes over a box: /);
  expect(existsSync(join(root, "crossed.html"))).toBe(true);
  expect(command("preview", "login.cmp").stderr).toBe("");
});
