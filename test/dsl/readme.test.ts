import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

const readme = readFileSync("README.md", "utf8");
const [source, message] = [...readme.matchAll(/```text\n([\s\S]*?)```/g)].map(
  (block) => block[1]!,
);
const cli = join(process.cwd(), "dist/dsl/cli.js");
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-readme-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

function check(text: string, ...flags: string[]) {
  writeFileSync(join(root, "order.cmp"), text);
  return spawnSync(process.execPath, [cli, "check", ...flags, "order.cmp"], {
    cwd: root,
    encoding: "utf8",
  });
}

test("the README story passes as told and fails in another order with the printed message", () => {
  expect(check(source!).status).toBe(0);
  const result = check(source!, "--all-orders");
  expect(result.status).toBe(1);
  expect(result.stdout).toBe(message);
});

test("the correction named in the README makes every order pass", () => {
  const step = 'step "Ship": ship(order)';
  expect(readme).toContain("`" + step + ' after "Pay"`');
  const fixed = source!.replace(step, step + ' after "Pay"');
  expect(check(fixed, "--all-orders").status).toBe(0);
});
