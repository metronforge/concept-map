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
import type { DraftRules } from "../../../src/schema/playwright-rules.js";
import type { RunEvent } from "../../../src/schema/playwright-run.js";
import { calls, inOrder, observed, state, visit } from "./draft-cases.js";

function drawn(events: RunEvent[], rules?: DraftRules) {
  const source = makeDraft({ ...observed(), events: inOrder(events) }, rules);
  const program = loadProgram("draft.cmp", () => source);
  const map = toSourceMap(program, runAll(program));
  const nodes = map.nodes;
  return {
    source,
    map,
    boxes: Object.values(nodes).map(({ label }) => label),
    arrows: Object.values(map.edges).map(
      ({ from, to, label }) =>
        `${nodes[from]!.label} -${label}-> ${nodes[to]!.label}`,
    ),
  };
}

test("draws what the test checks as boxes and its actions as arrows", () => {
  const { boxes, arrows, map, source } = drawn([
    visit("open", "/"),
    visit("click", "Create"),
    state("Save", "toBeDisabled"),
    state("Title", "toBeVisible"),
    visit("fill", "Title"),
    state("Save", "toBeEnabled"),
    visit("clear", "Title"),
    state("Save", "toBeDisabled"),
    state("Title", "toBeVisible"),
  ]);
  expect(boxes).toEqual(["Start", "Save is disabled +1", "Save is enabled"]);
  expect(arrows).toEqual([
    "Start -click Create +1-> Save is disabled +1",
    "Save is disabled +1 -fill Title-> Save is enabled",
    "Save is enabled -clear Title-> Save is disabled +1",
  ]);
  expect(Object.values(map.nodes)[0]!.kind).toBe("start-mark");
  expect(map.kinds!["start-mark"]!.shape).toBe("initial");
  expect(map.edgeKinds).toBeUndefined();
  expect(map.scenarios[0]!.variables).toBeUndefined();
  expect(source).toContain('step "Save is disabled, Title is shown"');
  expect(source).toContain('note "Test: open / → click Create"');
  expect(print(parse(source))).toBe(source);
});

test("keeps states apart that expect different values", () => {
  const role = (value: number, text?: string) =>
    state("Role", "toHaveText", { value, ...(text && { text }) });
  const change = visit("select", "Role");
  expect(drawn([role(1), change, role(2), change, role(1)]).boxes).toEqual([
    "Start",
    "Role has text 1",
    "Role has text 2",
  ]);
  expect(drawn([role(1), change, role(1)]).boxes).toEqual([
    "Start",
    "Role has the expected text",
  ]);
  expect(drawn([role(1, "driver"), change, role(2, "flight")]).boxes).toEqual([
    "Start",
    "Role: driver",
    "Role: flight",
  ]);
});

test("names an arrow for a test step or the hooks that lie wholly on it", () => {
  const signIn = { steps: ["Sign in"], group: 0 };
  const { arrows } = drawn([
    { ...visit("open", "/"), hook: true },
    { ...visit("click", "Accept"), hook: true },
    { ...visit("fill", "Email"), ...signIn },
    { ...visit("click", "Send"), ...signIn },
    state("Welcome", "toBeVisible"),
    { ...visit("click", "One"), steps: ["Split"], group: 1 },
    state("First", "toBeVisible"),
    { ...visit("click", "Two"), steps: ["Split"], group: 1 },
    state("Second", "toBeVisible"),
  ]);
  expect(arrows).toEqual([
    "Start -before the test-> Ready for the test",
    "Ready for the test -Sign in-> Welcome is shown",
    "Welcome is shown -click One-> First is shown",
    "First is shown -click Two-> Second is shown",
  ]);
});

test("breaks a long way without checks where a form is sent, and folds repeats", () => {
  const create = [
    visit("click", "Create"),
    visit("fill", "Title"),
    visit("click", "Save"),
  ];
  const { arrows, source } = drawn([
    ...create,
    ...create,
    ...create,
    visit("click", "List"),
    visit("click", "First"),
    state("Details", "toBeVisible"),
  ]);
  expect(arrows).toEqual([
    "Start -click Save +2, 3 times-> After: click Save",
    "After: click Save -click First +1-> Details is shown",
  ]);
  expect(source).toContain("does not check a box that begins with After");
});

test("uses the answers of an API test that has no named checks", () => {
  const call = (path: string, response: number) =>
    ({
      ...calls[0]!,
      target: { method: "POST", path, from: "test" },
      response,
    }) as RunEvent;
  expect(drawn([call("/orders", 201), call("/orders", 409)]).arrows).toEqual([
    "Start -POST /orders-> POST /orders answers 201",
    "POST /orders answers 201 -POST /orders-> POST /orders answers 409",
  ]);
});

test("applies rules for hiding, naming and grouping", () => {
  const row = state("locator('.x-row')", "toBeVisible");
  const { source, arrows } = drawn([...observed().events, row], {
    hide: ["GET /reset"],
    names: { "GET /orders": "Orders API", "locator('.x-row')": "Order 7" },
    groups: { "Sign in": { events: ["fill Email", "click Sign in"] } },
  });
  expect(arrows).toEqual(["Start -Sign in-> Order 7 is shown"]);
  expect(source).toContain("Sign in (fill Email → click Sign in)");
  expect(source).toContain("The page sent Orders API (503)");
  expect(source).not.toContain("/reset");
});

test("shows where a failed test stops", () => {
  const failed = { ...state("Order 7", "toBeVisible"), failed: true };
  failed.duration = 1500;
  const run = { ...observed(), status: "failed" as const };
  const checked = makeDraft({ ...run, events: [visit("open", "/"), failed] });
  expect(checked).toContain('actual "Not there after 1.5 s"');
  expect(checked).toContain('end "Expected: Order 7 is shown"');
  const stuck = { ...visit("click", "Pay"), failed: true };
  expect(makeDraft({ ...run, events: [visit("open", "/"), stuck] })).toContain(
    'end "Expected: After: click Pay"',
  );
});

test("a failed check that already names its box does not number it again", () => {
  const list = state("List", "toBeVisible");
  const failed = { ...list, failed: true };
  const run = { ...observed(), status: "failed" as const };
  const events = inOrder([
    list,
    state("First", "toBeVisible"),
    visit("click", "Next"),
    state("Page", "toBeHidden"),
    visit("click", "Back"),
    failed,
    state("Second", "toBeVisible"),
  ]);
  expect(makeDraft({ ...run, events })).toContain(
    'end "Expected: List is shown +1 (2)"',
  );
});

test("reports unmatched rules with the closest event, and rejects nonconsecutive groups", () => {
  expect(() => makeDraft(observed(), { hide: ["GET /resit"] })).toThrow(
    'Hide rule matches no event "GET /resit". Closest event is "GET /reset".',
  );
  expect(() =>
    makeDraft(observed(), {
      groups: { Wrong: { events: ["click Sign in", "fill Email"] } },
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
