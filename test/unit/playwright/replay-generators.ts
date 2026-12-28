import * as fc from "fast-check";
import { state, visit } from "./draft-cases.js";
import type { RunEvent, RunFile } from "../../../src/schema/playwright-run.js";
export const events = fc.array(
  fc
    .tuple(
      fc.constantFrom("Save", "名前", 'A "quote"', "end", "5 things"),
      fc.constantFrom("open", "click", "fill", "select", "see", "plain"),
      fc.constantFrom("toBeVisible", "toBeHidden", "toHaveText"),
      fc.record({ hook: fc.boolean(), group: fc.integer({ min: 0, max: 2 }) }),
    )
    .map(([label, action, is, { hook, group }]): RunEvent => {
      if (action === "plain")
        return { ...state("Result", is), check: undefined };
      return {
        ...(action === "see" ? state(label, is) : visit(action, label)),
        group,
        steps: group ? ["Step " + group] : [],
        ...(hook && { hook: true as const }),
      };
    }),
  { minLength: 1, maxLength: 24 },
);

export const actions = fc.array(
  fc.record({
    action: fc.constantFrom("click", "fill", "see", "wait"),
    role: fc.constantFrom("button", "textbox", "element"),
    duration: fc.integer({ min: 0, max: 1000 }),
  }),
  { minLength: 2, maxLength: 8 },
);

export function observed(rows: fc.ArbitraryValue<typeof actions>): RunFile {
  const labels = [
    "Réserver",
    "Power",
    "Order 7",
    "名前",
    "Confirm",
    "type",
    "Continue",
    "Save",
  ];
  const events = rows.map(({ role, action, duration }, i): RunEvent => ({
    action,
    target: { role, label: labels[i]! },
    start: i * 1500,
    duration,
    failed: false,
    steps: [],
  }));
  return {
    title: "A recorded run",
    status: "passed",
    version: 1,
    pageRequests: false,
    events,
  };
}
