import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { vi } from "vitest";
import { draft } from "../../../src/dsl/cli/draft/command.js";

export function folder() {
  const root = mkdtempSync(join(tmpdir(), "draft-folder-"));
  const input = join(root, "runs");
  const output = join(root, "nested", "drafts");
  const rules = join(root, "rules.json");
  mkdirSync(input);
  const target = (name: string) => join(output, name + ".cmp");
  function invoke(...args: string[]) {
    const stdout = vi.spyOn(console, "log").mockImplementation(() => {});
    const stderr = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const code = draft([input, ...args]);
      return {
        code,
        out: stdout.mock.calls.flat().join("\n"),
        err: stderr.mock.calls.flat().join("\n"),
      };
    } finally {
      stdout.mockRestore();
      stderr.mockRestore();
    }
  }
  return {
    input,
    output,
    target,
    invoke,
    draw: (...args: string[]) => invoke("-o", output, ...args),
    put: (name: string, data: unknown) =>
      writeFileSync(join(input, name + ".json"), JSON.stringify(data)),
    rules: (data: unknown) => {
      writeFileSync(rules, JSON.stringify(data));
      return ["--rules", rules];
    },
    read: (name: string) =>
      existsSync(target(name)) ? readFileSync(target(name), "utf8") : undefined,
    clean: () => rmSync(root, { recursive: true, force: true }),
  };
}
