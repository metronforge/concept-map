import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const library = `
entity Call { approved: boolean = false done: boolean = false }
entity Agent {}
deleteCall: Call
agent: Agent
reviewer: Agent
op run(call: Call) by a: Agent {
  requires call.approved and call.done == false
  effect call.done := true
}
op approve(call: Call) { effect call.approved := true }
`;
const attempt = 'step "Denied": run(deleteCall) by agent refused';
const story = `use "lib.cmp"\nscenario "Call" { ${attempt} }`;
const reason = "Refused: deleteCall.approved is false. Nothing changes.";

async function withFile(
  work: (file: string) => void | Promise<void>,
  source = story,
): Promise<void> {
  const folder = mkdtempSync(join(tmpdir(), "cmap-refused-"));
  try {
    const file = join(folder, "main.cmp");
    writeFileSync(join(folder, "lib.cmp"), library);
    writeFileSync(file, source);
    await work(file);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const cli = (...args: string[]) =>
  spawnSync(process.execPath, ["dist/dsl/cli.js", ...args], {
    encoding: "utf8",
  });

test("compile, run, check and map carry the refusal through the CLI", () =>
  withFile((file) => {
    const compiled = cli("compile", file);
    expect(compiled.status, compiled.stderr).toBe(0);
    expect(JSON.parse(compiled.stdout).scenarios[0].steps[0].refused).toBe(
      true,
    );
    const ran = cli("run", file);
    expect(ran.status, ran.stderr).toBe(0);
    const step = JSON.parse(ran.stdout)[0].steps[0];
    expect(step).toMatchObject({ refused: "call.approved", changes: [] });
    expect(step).not.toHaveProperty("outcome");
    expect(cli("check", file).status).toBe(0);
    const map = cli("map", file);
    expect(map.status, map.stderr).toBe(0);
    expect(JSON.parse(map.stdout).scenarios[0].steps[0].text).toBe(reason);
  }));

test("coverage groups untested conditions under their declarations", () =>
  withFile((file) => {
    const plain = cli("check", "--coverage", file);
    expect(plain.status, plain.stderr).toBe(0);
    expect(plain.stdout).toContain(
      "untested condition run: call.done == false",
    );
    expect(plain.stdout).not.toContain("untested condition run: call.approved");
    expect(plain.stdout).toContain("unused operation run");
    const report = cli("check", "--coverage", "--json", file);
    expect(report.status, report.stderr).toBe(0);
    const [{ groups }] = JSON.parse(report.stdout);
    expect(groups[0]).toMatchObject({ imported: false, conditions: [] });
    expect(groups[1]).toMatchObject({
      imported: true,
      operations: ["run", "approve"],
      conditions: [{ operation: "run", condition: "call.done == false" }],
    });
  }));

test("fmt wraps refused in the attribute position and leaves the result stable", () =>
  withFile(
    (file) => {
      const formatted = cli("fmt", file);
      expect(formatted.status, formatted.stderr).toBe(0);
      expect(readFileSync(file, "utf8")).toContain(
        'by agent\n    refused actual "allowed" note "Review"',
      );
      expect(cli("fmt", "--check", file).status).toBe(0);
    },
    story
      .replace("Denied", "D".repeat(61))
      .replace(
        "by agent refused",
        'by agent refused actual "allowed" note "Review"',
      ),
  ));

const race = `use "lib.cmp"
scenario "Race" {
  parallel {
    lane agent { ${attempt} }
    lane reviewer { step "Approve": approve(deleteCall) }
  }
  end "Reviewed" { deleteCall.approved }
}`;

test("all-orders requires a refusal in every allowed order", () =>
  withFile((file) => {
    expect(cli("check", file).status).toBe(0);
    const all = cli("check", "--all-orders", "--json", file);
    expect(all.status, all.stderr).toBe(1);
    expect(JSON.parse(all.stdout)[0].diagnostics[0]).toMatchObject({
      code: "not-refused",
      data: { step: "Denied" },
    });
    writeFileSync(
      file,
      race.replace("approve(deleteCall)", 'approve(deleteCall) after "Denied"'),
    );
    const ordered = cli("check", "--all-orders", file);
    expect(ordered.status, ordered.stdout + ordered.stderr).toBe(0);
  }, race));

test("a wrong lane keeps its usual error", () =>
  withFile(
    (file) => {
      const result = cli("check", "--json", file);
      expect(result.status).toBe(1);
      expect(JSON.parse(result.stdout)[0].diagnostics[0].code).toBe(
        "wrong-lane",
      );
    },
    race.replace("lane agent", "lane reviewer"),
  ));

test("preview includes the refusal and reports an allowed attempt", () =>
  withFile((file) => {
    const html = file.replace(".cmp", ".html");
    const success = cli("preview", file);
    expect(success.status, success.stderr).toBe(0);
    expect(readFileSync(html, "utf8")).toContain(reason);
    allowAttempt(file);
    for (const args of [
      ["run"],
      ["map"],
      ["preview"],
      ["check", "--coverage"],
    ]) {
      const failure = cli(...args, file);
      expect(failure.status).toBe(1);
      expect(failure.stdout + failure.stderr).toMatch(/run.*all conditions/);
    }
  }));

function allowAttempt(file: string): void {
  writeFileSync(
    file,
    story.replace(attempt, "start { deleteCall.approved = true } " + attempt),
  );
}

test("watch rebuilds a refused attempt and reports when it becomes allowed", () =>
  withFile(async (file) => {
    const watcher = spawn(process.execPath, [
      "dist/dsl/cli.js",
      "watch",
      file,
      "--port",
      "0",
    ]);
    const closed = once(watcher, "close");
    let output = "";
    watcher.stdout.setEncoding("utf8").on("data", (chunk: string) => {
      output += chunk;
    });
    watcher.stderr.setEncoding("utf8").on("data", (chunk: string) => {
      output += chunk;
    });
    try {
      await expect.poll(() => output, { timeout: 5000 }).toContain("watching");
      allowAttempt(file);
      await expect
        .poll(() => output, { timeout: 5000 })
        .toMatch(/run.*all conditions/);
    } finally {
      watcher.kill();
      await closed;
    }
  }));
