import type { TestStep } from "@playwright/test/reporter";
import type { RunEvent } from "../schema/playwright-run.js";
import { locatorTarget } from "./locator.js";
import { pagePath, requestTarget } from "./request-target.js";

const actions = {
  Fill: "fill",
  Click: "click",
  "Double click": "doubleClick",
  "Wait for selector": "wait",
  Press: "press",
  Check: "check",
  Uncheck: "uncheck",
  "Select option": "select",
  Hover: "hover",
  Focus: "focus",
  Type: "type",
  Tap: "tap",
} as const;

interface StepContext {
  base: number;
  titles: string[];
  group?: number;
}

function eventOf(step: TestStep, context: StepContext): RunEvent | undefined {
  const common = {
    start: Math.max(
      0,
      (step.startTime?.getTime() ?? context.base) - context.base,
    ),
    duration: Math.max(0, step.duration ?? 0),
    failed: step.error !== undefined,
    steps: context.titles,
    ...(context.group === undefined ? {} : { group: context.group }),
  };
  const params: Record<string, unknown> = step.params ?? {};
  const locator = params.locator ?? params.selector ?? step.subtitle;
  if (step.category === "expect")
    return {
      ...common,
      action: "see",
      target: locatorTarget(
        typeof params.locator === "string" ? params.locator : "",
      ),
    };
  if (step.category !== "pw:api") return;
  const verb = step.title.split(/["']/u, 1)[0]!.trim();
  if (verb === "Navigate") {
    const path = pagePath(params.url);
    return path ? { ...common, action: "open", target: { path } } : undefined;
  }
  if (typeof params.method === "string" && typeof params.url === "string") {
    const target = requestTarget(params.method, params.url, "test");
    return target ? { ...common, action: "call", target } : undefined;
  }
  const action = Object.hasOwn(actions, verb)
    ? actions[verb as keyof typeof actions]
    : undefined;
  if (action && typeof locator === "string")
    return { ...common, action, target: locatorTarget(locator) };
}

export function recordedSteps(steps: TestStep[], base: number): RunEvent[] {
  let nextGroup = 0;
  function walk(nodes: TestStep[], context: StepContext): RunEvent[] {
    return nodes.flatMap((step) => {
      if (step.category === "test.step") {
        return walk(step.steps ?? [], {
          ...context,
          titles: [...context.titles, step.title || "Step"],
          group: context.group ?? nextGroup++,
        });
      }
      const event = eventOf(step, context);
      return event ? [event] : [];
    });
  }
  return walk(steps, { base, titles: [] });
}

export function stepTitlesAt(steps: TestStep[], time: number): string[] {
  const enclosing = steps.filter((step) => {
    if (step.category !== "test.step") return false;
    const start = step.startTime.getTime();
    return time >= start && time < start + step.duration;
  });
  if (enclosing.length !== 1) return [];
  const [step] = enclosing;
  return [step!.title || "Step", ...stepTitlesAt(step!.steps, time)];
}
