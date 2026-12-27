import type {
  APIRequestContext,
  Page,
  Request,
  Response,
  TestInfo,
} from "@playwright/test";
import type { RequestSample } from "../schema/playwright-run.js";
import { observeDirectRequests } from "./direct-requests.js";
import { requestTarget } from "./request-target.js";
import { requestAnnotation } from "./transport.js";

function observePage(page: Page, samples: RequestSample[]) {
  const pending = new Map<Request, RequestSample>();
  const start = (request: Request) => {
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
  page.on("request", start);
  page.on("response", response);
  page.on("requestfinished", complete);
  page.on("requestfailed", fail);
  return () => {
    page.off("request", start);
    page.off("response", response);
    page.off("requestfinished", complete);
    page.off("requestfailed", fail);
    for (const request of pending.keys()) finish(request, false);
  };
}

/** An automatic fixture that sends redacted request metadata to the reporter.
 * @experimental
 */
export async function recordRequests(
  { page, request }: { page: Page; request: APIRequestContext },
  use: () => Promise<void>,
  testInfo: TestInfo,
): Promise<void> {
  const samples: RequestSample[] = [];
  const stopPage = observePage(page, samples);
  const stopRequest = observeDirectRequests(request, samples);
  const stopPageRequest = observeDirectRequests(page.request, samples);
  try {
    await use();
  } finally {
    stopPage();
    stopRequest();
    stopPageRequest();
    testInfo.annotations.push({
      type: requestAnnotation,
      description: JSON.stringify(samples),
    });
  }
}
