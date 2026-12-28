import type { APIRequestContext } from "@playwright/test";
import type { RequestSample } from "../schema/playwright-run.js";
import { requestTarget } from "./request-target.js";

/** Pages and their browser context can share the same request client. */
export function observeDirectRequests(samples: RequestSample[]) {
  const clients = new Map<APIRequestContext, () => void>();
  return {
    watch(client: APIRequestContext) {
      if (!clients.has(client)) clients.set(client, wrapFetch(client, samples));
    },
    stop() {
      for (const restore of clients.values()) restore();
    },
  };
}

function wrapFetch(context: APIRequestContext, samples: RequestSample[]) {
  const fetch = context.fetch;
  const fetchPage = fetch.bind(context) as typeof fetch;
  const observe: APIRequestContext["fetch"] = async (input, options) => {
    const started = Date.now();
    const reply = await fetchPage(input, options);
    const url = typeof input === "string" ? input : input.url();
    const method =
      options?.method ?? (typeof input === "string" ? "GET" : input.method());
    const target = requestTarget(method, url, "test");
    if (target) {
      samples.push({
        target,
        started,
        duration: Date.now() - started,
        failed: false,
        response: reply.status(),
      });
    }
    return reply;
  };
  context.fetch = observe;
  return () => {
    context.fetch = fetch;
  };
}
