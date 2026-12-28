import type {
  APIRequestContext,
  BrowserContext,
  Page,
  TestInfo,
} from "@playwright/test";
import type { RequestSample } from "../schema/playwright-run.js";
import { observeContext } from "./context-requests.js";
import { observeDirectRequests } from "./direct-requests.js";
import { requestAnnotation } from "./transport.js";

/** An automatic fixture that sends redacted request metadata to the reporter.
 * @experimental
 */
export async function recordRequests(
  { page, request }: { page: Page; request: APIRequestContext },
  use: () => Promise<void>,
  testInfo: TestInfo,
): Promise<void> {
  const samples: RequestSample[] = [];
  const first = page.context();
  const browser = first.browser();
  const direct = observeDirectRequests(samples);
  const contexts = new Map<BrowserContext, () => void>();
  const watch = (context: BrowserContext) => {
    if (contexts.has(context)) return;
    contexts.set(context, observeContext(context, samples));
    direct.watch(context.request);
  };
  try {
    watch(first);
    direct.watch(request);
    direct.watch(page.request);
    browser?.on("context", watch);
    await use();
  } finally {
    browser?.off("context", watch);
    for (const stop of contexts.values()) stop();
    direct.stop();
    testInfo.annotations.push({
      type: requestAnnotation,
      description: JSON.stringify(samples),
    });
  }
}
