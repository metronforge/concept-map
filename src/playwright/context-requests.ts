import type { BrowserContext, Request, Response } from "@playwright/test";
import type { RequestSample } from "../schema/playwright-run.js";
import { requestTarget } from "./request-target.js";

export function observeContext(
  context: BrowserContext,
  samples: RequestSample[],
) {
  const pending = new Map<Request, RequestSample>();
  const start = (request: Request) => {
    if (request.serviceWorker() !== null) return;
    const type = request.resourceType();
    if (type !== "fetch" && type !== "xhr") return;
    const target = requestTarget(request.method(), request.url(), "page");
    if (!target) return;
    const sample = { target, started: Date.now(), duration: 0, failed: false };
    pending.set(request, sample);
    samples.push(sample);
  };
  const response = (reply: Response) => {
    const sample = pending.get(reply.request());
    if (sample) sample.response = reply.status();
  };
  const finish = (request: Request, failed: boolean) => {
    const sample = pending.get(request);
    if (!sample) return;
    sample.duration = Date.now() - sample.started;
    sample.failed = failed;
    pending.delete(request);
  };
  const complete = (request: Request) => finish(request, false);
  const fail = (request: Request) => finish(request, true);
  context.on("request", start);
  context.on("response", response);
  context.on("requestfinished", complete);
  context.on("requestfailed", fail);
  return () => {
    context.off("request", start);
    context.off("response", response);
    context.off("requestfinished", complete);
    context.off("requestfailed", fail);
    for (const request of pending.keys()) finish(request, false);
  };
}
