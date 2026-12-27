import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";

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
