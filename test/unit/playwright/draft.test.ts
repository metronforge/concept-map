import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { draft } from "../../../src/dsl/cli/draft/command.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import {
  loadProgram,
  parse,
  print,
  runAll,
  toSourceMap,
} from "../../../src/dsl/index.js";

import { observed } from "./draft-cases.js";

test("uses canonical icons, explicit boxes, and one step for each group", () => {
  const text = makeDraft(observed(), {
    hide: ["GET /reset"],
    names: { "GET /orders": "Orders API" },
    groups: {
      "Sign in": { box: "Form", events: ["fill Email", "click Sign in"] },
    },
  });
  const source = parse(readFileSync("examples/icons/browser-api.cmp", "utf8"));
  const draft = parse(text);
  const original = new Map(source.icons?.map(({ id, path }) => [id, path]));
  for (const { id, path } of draft.icons ?? [])
    expect(path).toBe(original.get(id));
  expect(text).toContain('form: Group "Form"');
  expect(text).toContain('ordersApi: Api "Orders API"');
  expect(text).toContain('note "Fill Email, Click Sign in"');
  expect(draft.ops.some(({ name }) => name === "signIn")).toBe(true);
  expect(draft.arrows).toMatchObject([{ op: "signIn", label: "perform" }]);
  expect(
    draft.looks?.find(({ entity }) => entity === "Group")?.icon,
  ).toBeUndefined();
  expect(
    parse(makeDraft(observed())).ops.some(({ name }) => name === "original"),
  ).toBe(true);
  expect(text).not.toContain("/reset");
  expect(text.indexOf('step "Sign in"')).toBeLessThan(
    text.indexOf('step "GET /orders"'),
  );
  expect(text).toContain("outcome failed");
  expect(text).not.toContain("entity Field");
  expect(makeDraft(observed())).toContain('step "Original"');
});

test("reports unmatched rules with the closest event, and rejects nonconsecutive groups", () => {
  expect(() => makeDraft(observed(), { hide: ["GET /resit"] })).toThrow(
    'Hide rule matches no event "GET /resit". Closest event is "GET /reset".',
  );
  expect(() =>
    makeDraft(observed(), {
      groups: {
        Wrong: { box: "Box", events: ["click Sign in", "fill Email"] },
      },
    }),
  ).toThrow('Group "Wrong" needs consecutive test actions');
});

test("a run without recorded actions produces an idempotent comment-only draft", () => {
  const text = makeDraft({ ...observed(), events: [] });
  expect(text).toContain("Page requests were not recorded.");
  expect(print(parse(text))).toBe(text);
});

test("draft checks both JSON files and preserves an edited output until --force", () => {
  const folder = mkdtempSync(join(tmpdir(), "concept-map-draft-"));
  const input = join(folder, "run.json");
  const rules = join(folder, "rules.json");
  const output = join(folder, "draft.cmp");
  const diagnostics = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    writeFileSync(input, '{"version":2}');
    expect(draft([input])).toBe(1);
    expect(diagnostics).toHaveBeenLastCalledWith(
      expect.stringContaining("expected version 1"),
    );
    writeFileSync(input, JSON.stringify(observed()));
    writeFileSync(rules, '{"hide":[42]}');
    expect(draft([input, "--rules", rules])).toBe(1);
    expect(diagnostics).toHaveBeenLastCalledWith(
      expect.stringContaining("hide.0"),
    );
    writeFileSync(output, "// Edited");
    expect(draft([input, "-o", output])).toBe(1);
    expect(readFileSync(output, "utf8")).toBe("// Edited");
    expect(draft([input, "-o", output, "--force"])).toBe(0);
    expect(readFileSync(output, "utf8")).toBe(makeDraft(observed()));
  } finally {
    diagnostics.mockRestore();
    rmSync(folder, { recursive: true, force: true });
  }
});
