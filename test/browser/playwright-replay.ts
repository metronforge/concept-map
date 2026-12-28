import { execFile } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect } from "@playwright/test";

const run = promisify(execFile);
const processFile = "test/playwright-run/replay-sign-in.cmp";
const cli = "dist/dsl/cli.js";
const statusLink = { events: ["see status"], call: "see(page) by test" };

async function checkPassed(folder: string, file: string) {
  const rules = join(folder, "passing-links.json");
  const output = join(folder, "passing-replay.cmp");
  writeFileSync(
    rules,
    JSON.stringify({
      steps: {
        "Fill the form": {
          events: ["fill Email", "fill Password", "click Sign in"],
          call: "fill(page) by test",
        },
        "See signed-in status": statusLink,
      },
    }),
  );
  const result = await run(process.execPath, [
    cli,
    "replay",
    processFile,
    file,
    "--rules",
    rules,
    "-o",
    output,
  ]);
  expect(result.stdout).toBe("ok    4 steps -> Signed in (0 events hidden)\n");
  await run(process.execPath, [cli, "check", "--drawing", output]);
  await run(process.execPath, [cli, "fmt", "--check", output]);
}

async function checkFailed(folder: string, file: string) {
  const rules = join(folder, "failing-links.json");
  const output = join(folder, "failing-replay.cmp");
  writeFileSync(
    rules,
    JSON.stringify({ steps: { "See signed-in status": statusLink } }),
  );
  try {
    await run(process.execPath, [
      cli,
      "replay",
      processFile,
      file,
      "--rules",
      rules,
      "-o",
      output,
    ]);
    throw new Error("Expected the written process to reject the failed test.");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !("code" in error) ||
      error.code !== 1 ||
      !("stdout" in error)
    )
      throw error;
    expect(error.stdout).toMatch(
      /FAIL  event 2 "see status".*precondition failed.*replay-sign-in\.cmp:/,
    );
  }
  const source = readFileSync(output, "utf8");
  expect(source).toContain('actual "status does not have the expected text"');
  expect(source).toContain('end "Refused: See signed-in status"');
  expect(source).not.toContain("secret-");
}

async function checkOwnDraft(file: string) {
  const draft = file.replace(/\.json$/, ".cmp");
  const result = await run(process.execPath, [cli, "replay", draft, file]);
  expect(result.stdout).toMatch(
    /^ok    1 step -> status has the expected text /,
  );
}

export async function checkRecordedReplays(
  folder: string,
  passing: string,
  failing: string,
) {
  await checkPassed(folder, join(folder, passing));
  await checkOwnDraft(join(folder, passing));
  await checkFailed(folder, join(folder, failing));
}
