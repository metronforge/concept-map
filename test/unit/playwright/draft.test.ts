import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { draft } from "../../../src/dsl/cli/draft/command.js";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { parse, print } from "../../../src/dsl/index.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";

function event(
  action: "fill" | "click" | "see",
  label: string,
  start: number,
): RunEvent {
  return {
    action,
    target: { label, role: "button" },
    start,
    duration: 20,
    failed: false,
    steps: ["Original"],
  };
}

const calls: RunEvent[] = [
  {
    action: "call",
    target: { method: "GET", path: "/reset", from: "page" },
    response: 200,
    failed: false,
    start: 20,
    duration: 40,
    steps: [],
  },
  {
    action: "call",
    target: { method: "GET", path: "/orders", from: "page" },
    response: 503,
    failed: false,
    start: 60,
    duration: 40,
    steps: [],
  },
];

function observed(): RunFile {
  return {
    version: 1,
    title: "Sign in",
    status: "passed",
    pageRequests: false,
    events: [
      event("fill", "Email", 0),
      ...calls,
      event("click", "Sign in", 100),
    ],
  };
}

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
  expect(text).toContain('group_form: Group "Form"');
  expect(text).toContain('api_orders_api: Api "Orders API"');
  expect(text).toContain('note "Fill Email, Click Sign in"');
  expect(text).not.toContain("/reset");
  expect(text.indexOf('step "Sign in"')).toBeLessThan(
    text.indexOf('step "GET /orders"'),
  );
  expect(text).toContain("outcome failed");
  expect(text).not.toContain("entity Field");
  expect(makeDraft(observed())).toContain('step "Original"');
});

test("waits for assertion completion and prints fixed text for failure", () => {
  const run = observed();
  run.events = [
    { ...event("see", "Welcome", 5), duration: 1500, failed: true, steps: [] },
    { ...event("click", "Sign in", 10), duration: 550, steps: [] },
  ];
  const text = makeDraft(run);
  expect(text.indexOf('step "Click Sign in"')).toBeLessThan(
    text.indexOf('step "See Welcome"'),
  );
  expect(text).toContain('actual "Not there after 1.5 s"');
  expect(text).toContain('note "Took 0.55 s"');
  expect(text).toContain('end "See Welcome"');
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
