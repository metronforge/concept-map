import type { TestStep } from "@playwright/test/reporter";
import type { RunEvent } from "../schema/playwright-run.js";
import {
  actionOf,
  ExpectedValues,
  isGesture,
  noteRead,
  type RecordOptions,
  type Recording,
} from "./actions.js";
import { settleLabels } from "./locator.js";

interface StepContext {
  base: number;
  titles: string[];
  group?: number;
  hook?: true;
}

const isRunner = ({ category }: TestStep) =>
  category === "hook" || category === "fixture";

/** Everything before the body: beforeAll, beforeEach and fixtures. */
export const isBefore = (step: TestStep) =>
  step.category === "hook" && step.title === "Before Hooks";

function eventOf(
  step: TestStep,
  context: StepContext,
  recording: Recording,
): RunEvent | undefined {
  const action = actionOf(step, recording);
  if (!action) return;
  // Fixtures often watch the console with checks of plain values.
  if (context.hook && action.action === "see" && !step.params?.locator) return;
  return {
    start: Math.max(
      0,
      (step.startTime?.getTime() ?? context.base) - context.base,
    ),
    duration: Math.max(0, step.duration ?? 0),
    failed: step.error !== undefined,
    steps: context.titles,
    ...(context.group === undefined ? {} : { group: context.group }),
    ...(context.hook && { hook: true as const }),
    ...action,
  } as RunEvent;
}

export function recordedSteps(
  steps: TestStep[],
  base: number,
  options: RecordOptions = {},
) {
  const recording: Recording = { ...options, values: new ExpectedValues() };
  let nextGroup = 0;
  let unrecorded = 0;
  function walk(nodes: TestStep[], context: StepContext): RunEvent[] {
    return nodes.flatMap((step) => {
      const children = step.steps ?? [];
      if (step.category === "test.step")
        return walk(children, {
          ...context,
          titles: [...context.titles, step.title || "Step"],
          group: context.group ?? nextGroup++,
        });
      if (isBefore(step)) return walk(children, { ...context, hook: true });
      if (isRunner(step)) return context.hook ? walk(children, context) : [];
      if (noteRead(step, recording)) return [];
      if (isGesture(step)) unrecorded++;
      const event = eventOf(step, context, recording);
      return event ? [event] : [];
    });
  }
  const events = settleLabels(walk(steps, { base, titles: [] }));
  return { events, unrecorded };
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
