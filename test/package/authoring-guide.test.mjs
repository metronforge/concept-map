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

const guidePath = "docs/AUTHORING.md";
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
    files.filter((path) => path.startsWith("docs/")),
    [guidePath],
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

function runExamples(root, cli, guide) {
  const blocks = [...guide.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)];
  assert.deepEqual(
    blocks.map(([, language]) => language),
    ["cmp", "json", "js"],
  );
  for (const [index, name] of [
    "process.cmp",
    "map.json",
    "check-map.mjs",
  ].entries()) {
    writeFileSync(join(root, name), blocks[index][2]);
  }
  const run = (...args) =>
    execFileSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  assert.match(run(cli, "check", "process.cmp"), / -> Lit\n$/);
  assert.match(
    run(cli, "check", "--all-orders", "process.cmp"),
    /all .*states/,
  );
  run(cli, "preview", "process.cmp");
  assert.match(readFileSync(join(root, "process.html"), "utf8"), /Turn on/);
  assert.equal(run("check-map.mjs"), "Hard defects: 0\n");
}

const errors = {
  "reserved-property": "4:3:",
  "unset-property": '4:1: scenario "Check before measuring":',
  "missing-performer": '5:3: scenario "Omit the test", step "Sign in":',
  "missed-end": '5:1: scenario "Stopped half way":',
};

function checkDiagnostics(cli, guide) {
  const messages = [...guide.matchAll(/^\| `([^\n`]+)` +\|/gm)].map(
    ([, message]) => message,
  );
  assert.equal(messages.length, Object.keys(errors).length);
  for (const [i, [name, location]] of Object.entries(errors).entries()) {
    const file = `test/dsl/negative/${name}.cmp`;
    const result = spawnSync(process.execPath, [cli, "check", file], {
      encoding: "utf8",
    });
    assert.equal(result.status, 1, file);
    assert.equal(result.stdout, `FAIL  ${file}:${location} ${messages[i]}\n`);
    assert.equal(result.stderr, "");
  }
}

test("the packed authoring guide ships and its examples and diagnostics work", () => {
  const root = mkdtempSync(join(tmpdir(), "concept-map-authoring-"));
  try {
    const { guide, files, installed } = unpackGuide(root);
    assert.ok(guide.trimEnd().split("\n").length <= 150);
    for (const [, target] of guide.matchAll(/\]\(\.\.\/([^\s)]+)\)/g)) {
      assert.ok(files.includes(target), `${target} is in the package`);
    }
    const cli = join(installed, "dist/dsl/cli.js");
    runExamples(root, cli, guide);
    checkDiagnostics(cli, guide);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
