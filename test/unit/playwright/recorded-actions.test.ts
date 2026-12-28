import type { TestResult, TestStep } from "@playwright/test/reporter";
import { expect, test } from "vitest";
import { recordedRun } from "../../../src/playwright/recorded-run.js";
import type { RecordOptions } from "../../../src/playwright/actions.js";

type Params = Record<string, unknown>;
const step = (category: string, title: string, steps: unknown[]) =>
  ({ category, title, steps }) as unknown as TestStep;
const act = (title: string, params?: Params) =>
  ({ category: "pw:api", title, params }) as unknown as TestStep;
const expected = (title: string, params?: Params) =>
  ({ category: "expect", title, params }) as unknown as TestStep;

function recorded(steps: TestStep[], options?: RecordOptions) {
  const result = {
    status: "passed",
    startTime: new Date(0),
    annotations: [],
    steps,
  } as unknown as TestResult;
  return recordedRun("A test", result, options);
}

const save = "getByLabel('Save')";

test("records what the hooks do before the body, without the runner's work", () => {
  const { events } = recorded([
    step("hook", "Before Hooks", [
      step("fixture", 'Fixture "page"', [act("Create page")]),
      step("hook", "beforeEach hook", [
        act("Navigate", { url: "/users" }),
        step("test.step", "Sign in", [act("Click", { locator: save })]),
        expected('Expect "soft toBe"', { expected: "no console errors" }),
      ]),
    ]),
    act("Click", { locator: save }),
    step("hook", "After Hooks", [
      step("hook", "afterEach hook", [act("Navigate", { url: "/logout" })]),
    ]),
  ]);
  expect(
    events.map(({ action, hook, steps }) => [action, hook, steps]),
  ).toEqual([
    ["open", true, []],
    ["click", true, ["Sign in"]],
    ["click", undefined, []],
  ]);
});

test("records which check a test makes", () => {
  const { events } = recorded([
    expected('Expect "toBeDisabled"', { locator: save }),
    expected('Expect "not toBeVisible"', { locator: save }),
    expected('Expect "soft not toHaveText"', { locator: save, expected: "x" }),
    expected('Expect "toHaveURL"', { expected: "/users" }),
    expected('Expect "toBe"', { expected: 1 }),
    expected('Expect "a message of the author"', { locator: save }),
  ]);
  expect(events.map((event) => "check" in event && event.check)).toEqual([
    { is: "toBeDisabled" },
    { is: "toBeVisible", not: true },
    { is: "toHaveText", not: true, value: 1 },
    { is: "toHaveURL", value: 1 },
    false,
    false,
  ]);
  expect(events[3]!.target).toEqual({ role: "page", label: "page" });
  expect(events[4]!.target).toEqual({ role: "element", label: "Result" });
});

test("an option set to false turns a check round", () => {
  const checkOf = (title: string, value: unknown) => {
    const [event] = recorded([
      expected(`Expect "${title}"`, { locator: save, expected: value }),
    ]).events;
    return "check" in event! && event.check;
  };
  for (const [is, option] of [
    ["toBeAttached", "attached"],
    ["toBeChecked", "checked"],
    ["toBeEditable", "editable"],
    ["toBeEnabled", "enabled"],
    ["toBeVisible", "visible"],
  ] as const) {
    expect(checkOf(is, { [option]: true })).toEqual({ is });
    expect(checkOf(is, { [option]: false })).toEqual({ is, not: true });
    expect(checkOf("soft not " + is, { [option]: false })).toEqual({ is });
  }
  // Neither ticked nor unticked.
  expect(checkOf("toBeChecked", { indeterminate: true })).toBe(false);
});

test("records the expected text only on request", () => {
  const steps = [
    expected('Expect "toHaveText"', { locator: save, expected: "Saved" }),
    expected('Expect "toHaveCount"', { locator: save, expected: 0 }),
    expected('Expect "toHaveText"', { locator: save, expected: "a\nb" }),
    expected('Expect "toHaveURL"', {
      expected: "https://private.example/users?token=secret",
    }),
  ];
  const texts = (options?: RecordOptions) =>
    recorded(steps, options).events.map(
      (event) => "check" in event && event.check?.text,
    );
  expect(texts()).toEqual([undefined, undefined, undefined, undefined]);
  expect(texts({ expectedText: true })).toEqual([
    "Saved",
    "0",
    undefined,
    "/users",
  ]);
});

test("tells equal and different expected values apart without recording them", () => {
  const text = (value: string, locator = save) =>
    expected('Expect "toHaveText"', { locator, expected: value });
  const run = recorded([
    text("driver"),
    text("flight"),
    text("driver"),
    text("driver", "getByRole('status')"),
  ]);
  expect(
    run.events.map((event) => "check" in event && event.check?.value),
  ).toEqual([1, 2, 1, 1]);
  expect(JSON.stringify(run)).not.toMatch(/driver|flight/);
});

test("a plain check names the element that the test has just read", () => {
  const { events } = recorded([
    act("Query count", { locator: save }),
    expected('Expect "toBe"', { expected: 1 }),
    act("Reload"),
    expected('Expect "toBe"', { expected: 1 }),
  ]);
  expect(events.map(({ target }) => target)).toEqual([
    { role: "element", label: "Save" },
    { role: "page", label: "page" },
    { role: "element", label: "Result" },
  ]);
});

test("records drags, files, shortcuts and page actions, but no typed text", () => {
  const { events, unrecorded } = recorded([
    act("Drag and drop", { source: save, target: "locator('#list')" }),
    act("Set input files", { locator: save, files: ["/home/ann/tax.pdf"] }),
    act('Press "Control+A"', { key: "Control+A" }),
    act('Press "h"', { key: "h" }),
    act('Press "Shift+KeyH"', { key: "Shift+KeyH" }),
    act('Press "hunter2"', { key: "hunter2" }),
    act('Type "hunter2"', { text: "hunter2" }),
    act("Reload"),
    act("Mouse down"),
    act("Mouse wheel", { deltaY: 5 }),
    act("Evaluate"),
  ]);
  const keyboard = { role: "keyboard", label: "keyboard" };
  const field = { role: "field", label: "Save" };
  expect(
    events.map((event) => ({
      action: event.action,
      target: event.target,
      ...("onto" in event && { onto: event.onto }),
      ...("key" in event && { key: event.key }),
    })),
  ).toEqual([
    {
      action: "drag",
      target: field,
      onto: { role: "element", label: "locator('#list')" },
    },
    { action: "attach", target: field },
    { action: "press", target: keyboard, key: "Control+A" },
    { action: "press", target: keyboard },
    { action: "press", target: keyboard },
    { action: "press", target: keyboard },
    { action: "type", target: keyboard },
    { action: "reload", target: { role: "page", label: "page" } },
  ]);
  expect(unrecorded).toBe(2);
});

test("takes the name of an element from a label, a pattern or the last part of a chain", () => {
  const target = (locator: string) =>
    recorded([act("Click", { locator })]).events[0]!.target;
  expect(target(save)).toEqual({ role: "element", label: "Save" });
  expect(target("getByRole('menuitem', { name: /^Folder$/i })")).toEqual({
    role: "menuitem",
    label: "Folder",
  });
  expect(target("getByRole('menuitem', { name: /[a-z]+-\\d/ })")).toEqual({
    role: "menuitem",
    label: "menuitem",
  });
  expect(
    target("getByRole('tree').getByRole('treeitem', { name: 'Home' }).first()"),
  ).toEqual({ role: "treeitem", label: "Home" });
  expect(target("The card")).toEqual({ role: "element", label: "The card" });
});

test("a label is a field once the run fills it", () => {
  const { events } = recorded([
    act("Click", { locator: save }),
    act('Fill "x"', { locator: save }),
  ]);
  expect(events.map(({ target }) => target)).toEqual([
    { role: "field", label: "Save" },
    { role: "field", label: "Save" },
  ]);
});
