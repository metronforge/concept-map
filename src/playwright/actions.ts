import type { TestStep } from "@playwright/test/reporter";
import {
  checks,
  propertyCheck,
  propertyName,
  keyName,
  type Check,
  type RunEvent,
} from "../schema/playwright-run.js";
import { checkValue, seen } from "./seen.js";
import { locatorTarget, type Target } from "./locator.js";
import { pagePath, requestTarget } from "./request-target.js";

const onElement = {
  Fill: "fill",
  Clear: "clear",
  Click: "click",
  "Double click": "doubleClick",
  "Wait for selector": "wait",
  Press: "press",
  Check: "check",
  Uncheck: "uncheck",
  "Select option": "select",
  "Set input files": "attach",
  Hover: "hover",
  Focus: "focus",
  Type: "type",
  Tap: "tap",
  Dispatch: "trigger",
} as const;
const onPage = {
  Reload: "reload",
  "Go back": "goBack",
  "Go forward": "goForward",
} as const;

type Common = "start" | "duration" | "failed" | "steps" | "group" | "hook";
type Without<Event> = Event extends unknown ? Omit<Event, Common> : never;

/** What a step says about the event, without its time and place. */
export type Action = Without<RunEvent>;

export interface RecordOptions {
  /** Record expected and received text. */
  expectedText?: boolean;
}

const page: Target = { role: "page", label: "page" };
const own = <T extends object>(table: T, key: string) =>
  Object.hasOwn(table, key) ? table[key as keyof T] : undefined;

/** Tells equal and different expected values apart without recording them. */
export class ExpectedValues {
  private readonly seen = new Map<string, unknown[]>();

  number(is: string, locator: string, expected: unknown) {
    if (typeof expected !== "string" && typeof expected !== "number") return;
    const key = JSON.stringify([is, locator]);
    const values = this.seen.get(key) ?? [];
    this.seen.set(key, values);
    if (!values.includes(expected)) values.push(expected);
    return values.indexOf(expected) + 1;
  }
}

export interface Recording extends RecordOptions {
  values: ExpectedValues;
  /** The element that the test has just read, as in
   * `expect(await row.count()).toBe(2)`. */
  read?: string;
}

const reads =
  /^(?:Query count|Is \w+|Get (?:attribute|HTML|inner text|input value|text content))/;

/** Remembers a read until the next action, and tells if the step was a read. */
export function noteRead(step: TestStep, recording: Recording) {
  if (step.category !== "pw:api") return false;
  const locator: unknown = step.params?.locator ?? step.subtitle;
  const read = reads.test(step.title) && typeof locator === "string";
  recording.read = read ? locator : undefined;
  return read;
}

/** Such as `toBeChecked({ checked: false })`, which wants an empty box. */
function turnedRound(is: string, expected: unknown) {
  if (typeof expected !== "object" || expected === null) return false;
  const option = is.slice("toBe".length).toLowerCase();
  return Object.entries(expected).some(
    ([name, value]) => name === option && value === false,
  );
}

const isMixed = (expected: unknown) =>
  typeof expected === "object" &&
  expected !== null &&
  "indeterminate" in expected &&
  expected.indeterminate === true;

function checkOf(
  title: string,
  locator: string,
  expected: unknown,
  { expectedText: asked, values }: Recording,
) {
  const match = /^Expect "(?:(?:soft|poll) )*(not )?(\w+)"$/.exec(title);
  const is = checks.find((name) => name === match?.[2]);
  if (!is) return;
  const check: Check = { is };
  const not = Boolean(match?.[1]);
  if (propertyCheck(is)) {
    if (not) check.not = true;
    const property = propertyName.safeParse(expected).data;
    if (property) check.property = property;
    return check;
  }
  if (isMixed(expected)) return;
  if (not !== turnedRound(is, expected)) check.not = true;
  const text = asked ? checkValue(is, expected) : undefined;
  const value = values.number(is, locator, expected);
  if (value) check.value = value;
  if (text) check.text = text;
  return check;
}

function assertion(
  step: TestStep,
  params: Record<string, unknown>,
  recording: Recording,
): Action {
  const locator = typeof params.locator === "string" ? params.locator : "";
  // Playwright leaves out an expected count of zero.
  const none = step.title.includes("toHaveCount") ? 0 : undefined;
  const expected = params.expected ?? none;
  const check = checkOf(step.title, locator, expected, recording);
  if (check && step.error?.message && !step.title.includes("poll "))
    seen(check, step.error.message, recording.expectedText);
  const target =
    !locator && (check?.is === "toHaveURL" || check?.is === "toHaveTitle")
      ? page
      : locatorTarget(locator || (recording.read ?? ""));
  return { action: "see", target, ...(check && { check }) };
}

function keyboard(verb: string, params: Record<string, unknown>) {
  const target = { role: "keyboard", label: "keyboard" };
  if (verb === "Type") return { action: "type" as const, target };
  if (verb !== "Press") return;
  const key = keyName.safeParse(params.key).data;
  return { action: "press" as const, target, ...(key && { key }) };
}

export function actionOf(
  step: TestStep,
  recording: Recording,
): Action | undefined {
  const params: Record<string, unknown> = step.params ?? {};
  if (step.category === "expect") return assertion(step, params, recording);
  if (step.category !== "pw:api") return;
  const verb = step.title.split(/["']/u, 1)[0]!.trim();
  if (verb === "Navigate") {
    const path = pagePath(params.url);
    return path ? { action: "open", target: { path } } : undefined;
  }
  if (typeof params.method === "string" && typeof params.url === "string") {
    const target = requestTarget(params.method, params.url, "test");
    return target ? { action: "call", target } : undefined;
  }
  if (verb === "Drag and drop" && typeof params.source === "string")
    return {
      action: "drag",
      target: locatorTarget(params.source),
      ...(typeof params.target === "string" && {
        onto: locatorTarget(params.target),
      }),
    };
  const whole = own(onPage, verb);
  if (whole) return { action: whole, target: page };
  const locator = params.locator ?? params.selector ?? step.subtitle;
  if (typeof locator !== "string") return keyboard(verb, params);
  const action = own(onElement, verb);
  const key =
    action === "press" ? keyName.safeParse(params.key).data : undefined;
  return (
    action && { action, target: locatorTarget(locator), ...(key && { key }) }
  );
}

/** Gestures that have no target to name. The run file only counts them. */
export const isGesture = ({ category, title }: TestStep) =>
  category === "pw:api" && /^(?:Mouse (?:down|wheel)|Touch)/.test(title);
