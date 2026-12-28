import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { replay } from "../../../src/dsl/cli/replay/command.js";
import { loadProgram } from "../../../src/dsl/cli/read.js";
import { runAll } from "../../../src/dsl/interpreter.js";

const model = `
entity Test {}
entity Button { done: boolean = false }
test: Test "Test"
go: Button "Go"
op click(target: Button) by a: Test {
  requires not target.done
  effect target.done := true
}
scenario "Go" {
  step "Click": click(go) by test
  end "Done" { go.done }
}
`;
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "concept-map-replay-"));
  const process = join(dir, "process.cmp");
  const input = join(dir, "run.json");
  const output = join(dir, "result", "replay.cmp");
  const rules = join(dir, "links.json");
  writeFileSync(process, model);
  mkdirSync(join(dir, "result"));
  const click = {
    action: "click",
    target: { role: "button", label: "Go" },
    start: 0,
    duration: 3,
    failed: false,
    steps: [],
  };
  const run = {
    version: 1,
    title: "Click",
    status: "passed",
    pageRequests: false,
    events: [click],
  };
  writeFileSync(input, JSON.stringify(run));
  return { dir, process, input, output, rules, run, click };
}

test("writes a relative use, protects the output, and writes failing replays too", () => {
  const f = fixture();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    const args = [f.process, f.input, "-o", f.output];
    expect(replay(args)).toBe(0);
    const original = readFileSync(f.output, "utf8");
    expect(original.startsWith('use "../process.cmp"')).toBe(true);
    expect(runAll(loadProgram(f.output))[0]?.end).toBe("Done");
    f.run.events.push({ ...f.click, start: 700 });
    writeFileSync(f.input, JSON.stringify(f.run));
    expect(replay(args)).toBe(1);
    expect(readFileSync(f.output, "utf8")).toBe(original);
    expect(replay([...args, "--force"])).toBe(1);
    expect(
      readFileSync(f.output, "utf8").match(/step "Click Go"/g),
    ).toHaveLength(2);
    expect(log).toHaveBeenLastCalledWith(
      expect.stringMatching(/event 2.*precondition failed.*process\.cmp:/),
    );
  } finally {
    log.mockRestore();
    error.mockRestore();
    rmSync(f.dir, { recursive: true, force: true });
  }
});

test("checks run and links JSON, and writes only its report without output", () => {
  const f = fixture();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(replay([f.process, f.input])).toBe(0);
    expect(log.mock.calls).toEqual([
      ["ok    1 step -> Done (0 events hidden)"],
    ]);
    expect(replay([f.process, f.input, "--unknown"])).toBe(2);
    expect(replay([f.process])).toBeUndefined();
    writeFileSync(
      f.rules,
      '{"steps":{"Invalid":{"events":["click Go"],"call":"click(go)","status":{"22x":"outcome ok"}}}}',
    );
    expect(replay([f.process, f.input, "--rules", f.rules])).toBe(1);
    expect(error).toHaveBeenLastCalledWith(
      expect.stringContaining("invalid replay links"),
    );
    writeFileSync(f.input, '{"version":2}');
    expect(replay([f.process, f.input])).toBe(1);
    expect(error).toHaveBeenLastCalledWith(
      expect.stringContaining("expected version 1"),
    );
  } finally {
    log.mockRestore();
    error.mockRestore();
    rmSync(f.dir, { recursive: true, force: true });
  }
});

test("a timeout after the last event writes a successful partial replay", () => {
  const f = fixture();
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    writeFileSync(f.input, JSON.stringify({ ...f.run, status: "timedOut" }));
    expect(replay([f.process, f.input, "-o", f.output])).toBe(0);
    expect(runAll(loadProgram(f.output))[0].end).toBe("Stopped after Click Go");
    expect(log.mock.calls[1][0]).toBe(
      'Test failed after event 1 "click Go" at 0.0 s. The failure itself was not recorded. The process allowed everything before it.',
    );
  } finally {
    log.mockRestore();
    error.mockRestore();
    rmSync(f.dir, { recursive: true, force: true });
  }
});
