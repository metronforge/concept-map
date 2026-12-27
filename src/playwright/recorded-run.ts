import type { TestResult, TestStep } from "@playwright/test/reporter";
import {
  eventTime,
  runFile,
  type RunEvent,
  type RequestSample,
} from "../schema/playwright-run.js";
import type { RecordOptions } from "./actions.js";
import { isBefore, recordedSteps, stepTitlesAt } from "./steps.js";
import { requestSamples } from "./transport.js";

function matchResponses(
  events: RunEvent[],
  samples: RequestSample[],
  base: number,
) {
  const direct = samples.filter(({ target }) => target.from === "test");
  for (const event of events) {
    if (event.action !== "call" || event.target.from !== "test") continue;
    const { method, path } = event.target;
    const match = direct.findIndex(
      (s) =>
        s.target.method === method &&
        s.target.path === path &&
        s.started <= base + event.start &&
        s.started + s.duration >= base + event.start,
    );
    if (match < 0) continue;
    const [sample] = direct.splice(match, 1);
    if (sample?.response !== undefined) event.response = sample.response;
  }
}

function pageCalls(
  result: TestResult,
  samples: RequestSample[],
  base: number,
): RunEvent[] {
  const hooks = result.steps.filter(
    ({ category }) => category === "hook" || category === "fixture",
  );
  const during = (step: TestStep, time: number) => {
    const start = step.startTime.getTime();
    return time >= start && time < start + step.duration;
  };
  return samples.flatMap(({ target, started, failed, response, duration }) => {
    if (target.from !== "page" || started < base) return [];
    const hook = hooks.find((step) => during(step, started));
    if (hook && !isBefore(hook)) return [];
    return [
      {
        action: "call",
        target,
        start: started - base,
        duration,
        failed,
        steps: stepTitlesAt(result.steps, started),
        ...(hook && { hook: true as const }),
        ...(response === undefined ? {} : { response }),
      },
    ];
  });
}

export function recordedRun(
  title: string,
  result: TestResult,
  options?: RecordOptions,
) {
  const base = result.startTime.getTime();
  const observed = requestSamples(result);
  const { events, unrecorded } = recordedSteps(result.steps, base, options);
  if (observed) {
    matchResponses(events, observed, base);
    events.push(...pageCalls(result, observed, base));
  }
  return runFile.parse({
    version: 1,
    title,
    status: result.status,
    pageRequests: observed !== undefined,
    ...(unrecorded && { unrecorded }),
    events: events.sort((a, b) => eventTime(a) - eventTime(b)),
  });
}
