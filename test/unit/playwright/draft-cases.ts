import type {
  Check,
  RunEvent,
  RunFile,
} from "../../../src/schema/playwright-run.js";

export function event(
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

export const calls: RunEvent[] = [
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

export function observed(): RunFile {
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

const plain = { start: 0, duration: 20, failed: false, steps: [] };

/** Spreads the events over time in the order given. */
export const inOrder = (events: RunEvent[]) =>
  events.map((event, i) => ({ ...event, start: i * 100 }));

/** An action of the test. */
export function visit(
  action: "open" | "click" | "fill" | "clear" | "select",
  label: string,
): RunEvent {
  return action === "open"
    ? { ...plain, action, target: { path: label } }
    : { ...plain, action, target: { role: "element", label } };
}

export function state(
  label: string,
  is: Check["is"],
  expected: Omit<Check, "is"> = {},
): Extract<RunEvent, { action: "click" | "see" }> {
  return {
    ...plain,
    action: "see",
    target: { role: "element", label },
    check: { is, ...expected },
  };
}
