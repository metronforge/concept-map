import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { folder } from "./folder-files.js";
import { observed, state, visit } from "./draft-cases.js";
import { run } from "./replay-drawing.js";

let f: ReturnType<typeof folder>;
beforeEach(() => {
  f = folder();
});
afterEach(() => f.clean());

const click = visit("click", "Next");
const check = state("Title", "toBeVisible");
const empty = run([]);

test("requires an output folder and ignores subfolders and other files", () => {
  expect(f.invoke()).toEqual({
    code: 1,
    out: "",
    err: "A folder needs an output folder. Add -o FOLDER.",
  });
  const none = { code: 1, out: "", err: "No run files in " + f.input + "." };
  expect(f.draw()).toEqual(none);
  mkdirSync(join(f.input, "more.json"));
  writeFileSync(join(f.input, "more.json", "b.json"), "{}");
  writeFileSync(join(f.input, "notes.txt"), "{}");
  expect(f.draw()).toEqual(none);
  f.put("a file", observed());
  expect(f.draw().code).toBe(0);
  expect(readdirSync(f.output)).toEqual(["a file.cmp"]);
  expect(f.read("a file")).toBe(makeDraft(observed()));
});

test("sorts by step count then name and prints status, overlaps and safe titles", () => {
  const long = run(
    Array.from({ length: 12 }, (_, i) =>
      i < 5 ? [{ ...check, duration: 110 }, click, check] : [click, check],
    ).flat(),
  );
  long.title = "Undo\nand\tredo";

  f.put("undo", long);
  f.put("z", { ...run([click]), title: "Has a title" });
  f.put("a", { ...run([check]), title: "A\u001bB\u2028C" });
  f.put("login", {
    ...run([{ ...check, duration: 110 }, click, check], "failed"),
    title: "Log in",
  });
  f.put("empty", empty);
  expect(f.draw()).toEqual({
    code: 0,
    err: "",
    out: [
      "12 steps  " +
        f.target("undo") +
        "  Undo and redo  (5 checks ran beside an action)",
      " 1 step   " + f.target("a") + "  A B C",
      " 1 step   " +
        f.target("login") +
        "  Log in  (failed, 1 check ran beside an action)",
      " 1 step   " + f.target("z") + "  Has a title",
      "Drew 4 of 5 runs. 1 has nothing to draw.",
    ].join("\n"),
  });
  expect(f.read("empty")).toBeUndefined();
});

test("checks all destinations before writing and leaves empty runs alone under force", () => {
  for (const name of ["a", "b", "c", "d"]) f.put(name, observed());
  mkdirSync(f.output, { recursive: true });
  writeFileSync(f.target("b"), "edit");
  expect(f.draw()).toEqual({
    code: 1,
    out: "",
    err:
      "1 draft already exists: " +
      f.target("b") +
      ". Use --force to replace it.",
  });
  expect(readdirSync(f.output)).toEqual(["b.cmp"]);
  for (const name of ["c", "d"]) writeFileSync(f.target(name), "edited");
  expect(f.draw().err).toBe(
    "3 drafts already exist, such as " +
      f.target("b") +
      ". Use --force to replace them.",
  );
  expect(f.read("a")).toBeUndefined();
  expect(f.read("b")).toBe("edit");
  f.put("d", empty);
  f.put("e", empty);
  const result = f.draw("--force");
  expect(result.code).toBe(0);
  expect(result.out).toMatch(/Drew 3 of 5 runs\. 2 have nothing to draw\.$/);
  expect(f.read("d")).toBe("edited");
  expect(f.read("b")).toBe(makeDraft(observed()));
});

test("reports invalid files in name order and still writes valid drafts", () => {
  f.put("z", { version: 2 });
  writeFileSync(join(f.input, "bad.json"), "not JSON");
  f.put("ok", observed());
  const result = f.draw();
  expect(result.code).toBe(1);
  expect(result.err).toBe(
    "FAIL  " +
      join(f.input, "bad.json") +
      ": invalid JSON\nFAIL  " +
      join(f.input, "z.json") +
      ": invalid Playwright run (expected version 1) at version",
  );
  expect(result.out).toMatch(/Drew 1 of 3 runs\. 2 could not be read\.$/);
  expect(f.read("ok")).toBe(makeDraft(observed()));
});

test("rules may match different runs, including one hidden entirely", () => {
  const hide = ["click Next"];
  const names = { Email: "Account" };
  const groups = { Submit: { events: ["fill Email", "click Sign in"] } };
  f.put("login", observed());
  f.put("hidden", run([click]));
  f.put("other", run([check]));
  expect(f.draw(...f.rules({ hide, names, groups })).code).toBe(0);
  expect(f.read("login")).toBe(makeDraft(observed(), { names, groups }));
  expect(f.read("hidden")).toBeUndefined();
  expect(f.read("other")).toBe(makeDraft(run([check])));
});

test.each([
  [
    { hide: ["click Nex"] },
    'Hide rule matches no event "click Nex". Closest event is "click Next".',
  ],
  [
    { names: { Nex: "Next" } },
    'Name rule matches no event "Nex". Closest event is "click Next".',
  ],
  [
    { groups: { Pair: { events: ["click Next", "see Title"] } } },
    'Group "Pair" needs consecutive test actions that belong to no other group.',
  ],
  [
    { groups: { Pair: { events: ["click Nex"] } } },
    'Group "Pair" matches no event "click Nex". Closest event is "click Next".',
  ],
] as const)(
  "rejects a rule with no match in any single run: %j",
  (rules, err) => {
    f.put("a", run([click]));
    f.put("b", run([check]));
    expect(f.draw(...f.rules(rules))).toEqual({ code: 1, out: "", err });
    expect(existsSync(f.output)).toBe(false);
  },
);
