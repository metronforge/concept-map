import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { checkPackLinks } from "./authoring-links.mjs";

const guidePath = "docs/AUTHORING.md";
const docs = [
  guidePath,
  "docs/FORMAT.md",
  "docs/PLAYWRIGHT.md",
  "docs/dsl/REFERENCE.md",
];
const kitchen = "examples/dsl/corpus/kitchen.cmp";
const examples = [kitchen, "examples/dsl/stdlib/playwright.cmp"];
const repository = resolve(".");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function unpackGuide(root) {
  const [pack] = JSON.parse(
    execFileSync(
      npm,
      ["pack", "--json", "--ignore-scripts", "--pack-destination", root],
      { encoding: "utf8" },
    ),
  );
  const files = pack.files.map(({ path }) => path);
  assert.deepEqual(
    files.filter((path) => path.startsWith("docs/")).sort(),
    docs,
  );
  assert.deepEqual(
    files.filter((path) => path.startsWith("examples/")).sort(),
    examples,
  );
  const installed = join(root, "node_modules/@metronforge/concept-map");
  mkdirSync(dirname(installed), { recursive: true });
  execFileSync("tar", [
    "-xzf",
    join(root, pack.filename),
    "-C",
    dirname(installed),
  ]);
  // npm tarballs use "package" as their top-level directory.
  symlinkSync(join(dirname(installed), "package"), installed, "dir");
  for (const name of ["zod", "@dagrejs"]) {
    symlinkSync(
      join(repository, "node_modules", name),
      join(root, "node_modules", name),
      "dir",
    );
  }
  return {
    files,
    installed,
    guide: readFileSync(join(installed, guidePath), "utf8"),
  };
}

function checkMissingAfter(root, cli, processSource, expectedOutput) {
  const unordered = processSource.replace(' after "Inspect"', "");
  assert.notEqual(unordered, processSource);
  writeFileSync(join(root, "missing-after.cmp"), unordered);
  const result = spawnSync(
    process.execPath,
    [cli, "check", "--all-orders", "missing-after.cmp"],
    {
      cwd: root,
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 1);
  assert.equal(result.stdout, expectedOutput);
  assert.equal(result.stderr, "");
}

function runExamples(root, cli, guide) {
  const blocks = [...guide.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)];
  assert.deepEqual(
    blocks.map(([, language]) => language),
    ["cmp", "text", "json"],
  );
  const [cmp, failure, map] = blocks.map(([, , content]) => content);
  writeFileSync(join(root, "process.cmp"), cmp);
  writeFileSync(join(root, "map.json"), map);
  const run = (...args) =>
    execFileSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  assert.match(run(cli, "check", "process.cmp"), / -> Released\n.* -> Held\n$/);
  const orders = run(cli, "check", "--all-orders", "process.cmp");
  assert.equal(orders.split(": all orders checked").length - 1, 2);
  assert.match(
    run(cli, "check", "--coverage", "process.cmp"),
    /untested condition release: c\.condition == sound/,
  );
  run(cli, "fmt", "--check", "process.cmp");
  run(cli, "preview", "process.cmp");
  assert.match(
    readFileSync(join(root, "process.html"), "utf8"),
    /Exhibit crate/,
  );
  assert.equal(
    run(cli, "check", "map.json"),
    "ok    map.json: 3 nodes, 2 arrows, 1 scenario\n",
  );
  assert.match(
    run(cli, "check", "--drawing", "process.cmp"),
    /: drawing, 3 nodes, 3 arrows, 2 scenarios\n$/,
  );
  checkMissingAfter(root, cli, cmp, failure);
}

function checkShippedExample(installed, cli, guide) {
  assert.ok(guide.includes(`](../${kitchen})`));
  const output = execFileSync(
    process.execPath,
    [cli, "check", "--all-orders", kitchen],
    { cwd: installed, encoding: "utf8" },
  );
  assert.match(output, /all orders checked .*"Dinner is served"\n$/);
}

const errors = {
  "reserved-property": "4:3:",
  "unset-property": '4:1: scenario "Check before measuring":',
  "missing-performer": '5:3: scenario "Omit the test", step "Sign in":',
  "two-true-outcomes":
    '11:3: scenario "Name one of two", step "Inspect the button":',
  "start-reads-itself": '8:5: scenario "Start from the body":',
  "set-twice-in-step": '11:3: scenario "Reset a pair", step "Reset both":',
  "not-refused": '5:3: scenario "An allowed call", step "Expect refusal":',
  "ambiguous-refusal":
    '7:3: scenario "Two false conditions", step "Expect refusal":',
  "missed-end": '5:1: scenario "Stopped half way":',
  "all-orders/unreachable-end": '35:3: scenario "Fill an order":',
  "all-orders/orders-incomplete": '11:1: scenario "Stamp":',
};

const fixes = {
  "reserved-property": "choose another name",
  "missing-performer": 'add "by test"',
  "two-true-outcomes":
    "make their conditions mutually exclusive, or move what they share to requires",
  "start-reads-itself": "write the value itself instead of charles.bodyTemp",
  "set-twice-in-step": "keep one value",
  "ambiguous-refusal":
    "split the attempt so that each step breaks one condition",
};

function checkDiagnostics(cli, guide) {
  const errorsSection = guide.split("## Errors and what to do\n")[1];
  assert.ok(errorsSection);
  const messages = [...errorsSection.matchAll(/^\| `([^\n`]+)` +\|/gm)].map(
    ([, message]) => message,
  );
  assert.equal(messages.length, Object.keys(errors).length);
  for (const [i, [name, location]] of Object.entries(errors).entries()) {
    const file = `test/dsl/negative/${name}.cmp`;
    const flags = name.startsWith("all-orders/") ? ["--all-orders"] : [];
    const result = spawnSync(process.execPath, [cli, "check", ...flags, file], {
      encoding: "utf8",
    });
    assert.equal(result.status, 1, file);
    const fix = fixes[name] ? `      fix: ${fixes[name]}\n` : "";
    assert.equal(
      result.stdout,
      `FAIL  ${file}:${location} ${messages[i]}\n${fix}`,
    );
    assert.equal(result.stderr, "");
  }
}

function checkReporterImport(root) {
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `const {default: Reporter, recordRequests} = await import("@metronforge/concept-map/playwright");
    if (typeof Reporter !== "function" || typeof recordRequests !== "function") process.exit(1);`,
    ],
    { cwd: root },
  );
}

test("the packed authoring guide ships and its examples and diagnostics work", () => {
  const root = mkdtempSync(join(tmpdir(), "concept-map-authoring-"));
  try {
    const { guide, files, installed } = unpackGuide(root);
    assert.ok(guide.trimEnd().split("\n").length <= 180);
    checkPackLinks(installed, files, docs, repository);
    const cli = join(installed, "dist/dsl/cli.js");
    runExamples(root, cli, guide);
    checkShippedExample(installed, cli, guide);
    checkDiagnostics(cli, guide);
    checkReporterImport(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the Playwright guide uses the installed reporter package name", () => {
  const guide = readFileSync("docs/PLAYWRIGHT.md", "utf8");
  assert.match(guide, /\["@metronforge\/concept-map\/playwright"\]/);
});
