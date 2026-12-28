import {
  propertyCheck,
  type Check,
  type RunEvent,
} from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { eventKey, eventLabel } from "./events.js";
import { locatorName, withoutIds } from "./locator-name.js";

export function shorten(text: string, limit = 60) {
  return text.length > limit ? text.slice(0, limit - 1).trimEnd() + "…" : text;
}

function targetName(event: RunEvent, names: DraftRules["names"] = {}) {
  for (const key of [eventKey(event), eventLabel(event)])
    if (Object.hasOwn(names, key)) return names[key]!;
  if (event.action === "call") return shorten(eventKey(event));
  return shorten(locatorName(eventLabel(event)));
}

const verbs: Partial<Record<RunEvent["action"], string>> = {
  doubleClick: "double click",
  select: "choose in",
  check: "tick",
  uncheck: "untick",
  focus: "move to",
  wait: "wait for",
  attach: "attach a file to",
  trigger: "send an event to",
  type: "type in",
  goBack: "go back",
  goForward: "go forward",
};

function pressText(event: RunEvent, name: string) {
  const key = "key" in event && event.key ? event.key : "a key";
  const keyboard = "role" in event.target && event.target.role === "keyboard";
  return keyboard || key !== "a key"
    ? `press ${key}`
    : `press a key in ${name}`;
}

export function actionText(event: RunEvent, names?: DraftRules["names"]) {
  const name = targetName(event, names);
  if (event.action === "call") return name;
  if (event.action === "press") return pressText(event, name);
  if (event.action === "reload") return "reload the page";
  const verb = verbs[event.action] ?? event.action;
  if (event.action === "goBack" || event.action === "goForward") return verb;
  if (event.action === "type" && event.target.role === "keyboard")
    return "type a text";
  const onto = "onto" in event && event.onto;
  return `${verb} ${name}${onto ? ` to ${shorten(locatorName(onto.label))}` : ""}`;
}

/** What holds when the assertion passes, and when its `not` form passes. */
const states: Partial<Record<Check["is"], [string, string]>> = {
  toBeAttached: ["is on the page", "is not on the page"],
  toBeChecked: ["is ticked", "is not ticked"],
  toBeDisabled: ["is disabled", "is enabled"],
  toBeEditable: ["can be edited", "cannot be edited"],
  toBeEmpty: ["is empty", "is not empty"],
  toBeEnabled: ["is enabled", "is disabled"],
  toBeFocused: ["has the focus", "does not have the focus"],
  toBeHidden: ["is hidden", "is shown"],
  toBeInViewport: ["is in view", "is out of view"],
  toBeVisible: ["is shown", "is hidden"],
};

const values: Partial<Record<Check["is"], string>> = {
  toContainClass: "class",
  toContainText: "text",
  toHaveAttribute: "attribute",
  toHaveClass: "class",
  toHaveCount: "count",
  toHaveCSS: "style",
  toHaveText: "text",
  toHaveTitle: "title",
  toHaveURL: "address",
  toHaveValue: "value",
  toHaveValues: "values",
  toMatchAriaSnapshot: "structure",
};

/** Older recorders mistook the property name for the expected value. */
export function expectation(event: RunEvent) {
  const check = "check" in event ? event.check : undefined;
  return check && propertyCheck(check.is)
    ? { ...check, value: undefined, text: undefined }
    : check;
}

export function knownExpectation(event: RunEvent) {
  const check = expectation(event);
  return (
    event.action === "call" || !!(check && (states[check.is] || check.value))
  );
}

export function checkText(
  event: RunEvent,
  /** The run expects several values of this target. */
  several: boolean,
  names?: DraftRules["names"],
  observed = false,
) {
  const name = targetName(event, names);
  if (event.action === "call") return `${name} answers ${event.response}`;
  const check = expectation(event);
  if (!check) return `${name} is as expected`;
  if (observed && check.seen === "missing") return `${name} is not found`;
  const not = observed ? !check.seenText && !check.not : check.not;
  const text = observed ? (check.seenText ?? check.text) : check.text;
  const state = states[check.is]?.[not ? 1 : 0];
  if (state) return `${name} ${state}`;
  const value = values[check.is] ?? "value";
  if (text !== undefined) {
    const prefix = check.is === "toHaveCount" ? value : check.property;
    const shown = prefix ? `${prefix} ${text}` : text;
    return `${name}${not ? " is not" : ""}: ${shorten(withoutIds(shown))}`;
  }
  const has = not ? "does not have" : "has";
  return several && check.value
    ? `${name} ${has} ${value} ${check.value}`
    : `${name} ${has} the expected ${value}${check.property ? ` (${check.property})` : ""}`;
}
