import { EventEmitter } from "node:events";
import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { expect, test } from "vitest";
import type { RequestSample } from "../../../src/schema/playwright-run.js";
import { recordRequests } from "../../../src/playwright/fixture.js";

function requestContext() {
  return {
    fetch: async () => ({ status: () => 201 }),
  } as unknown as APIRequestContext;
}

function newContext(browser: EventEmitter | null) {
  return Object.assign(new EventEmitter(), {
    browser: () => browser,
    request: requestContext(),
  });
}

function newPage(context: ReturnType<typeof newContext>) {
  return Object.assign(new EventEmitter(), {
    context: () => context,
    request: context.request,
  });
}

function send(
  page: ReturnType<typeof newPage>,
  path: string,
  { type = "fetch", worker = false, failed = false } = {},
) {
  const request = {
    method: () => "GET",
    url: () => path,
    resourceType: () => type,
    serviceWorker: () => (worker ? {} : null),
  };
  for (const emitter of [page.context(), page]) {
    emitter.emit("request", request);
    if (failed) emitter.emit("requestfailed", request);
    else {
      emitter.emit("response", { request: () => request, status: () => 200 });
      emitter.emit("requestfinished", request);
    }
  }
}

function fixture(browser: EventEmitter | null = new EventEmitter()) {
  const context = newContext(browser);
  const page = newPage(context);
  const info = { annotations: [] } as unknown as TestInfo;
  const request = requestContext();
  const run = (use: () => Promise<void>) =>
    recordRequests({ page: page as unknown as Page, request }, use, info);
  const samples = (): RequestSample[] =>
    JSON.parse(info.annotations[0]!.description!);
  return { context, page, request, run, samples };
}

test("records only fetch and XHR and marks the report annotation private", async () => {
  const page = newPage(newContext(null));
  const info = { annotations: [] } as unknown as TestInfo;
  await recordRequests(
    { page: page as unknown as Page, request: requestContext() },
    async () => {
      for (const type of [
        "fetch",
        "xhr",
        "document",
        "script",
        "stylesheet",
        "image",
        "font",
        "media",
      ]) {
        send(page, "/" + type, { type });
      }
    },
    info,
  );
  const annotation = info.annotations[0]!;
  const samples = JSON.parse(annotation.description!);
  expect(
    samples.map(({ target }: { target: { path: string } }) => target.path),
  ).toEqual(["/fetch", "/xhr"]);
  expect(annotation.type).toMatch(/^_/);
});

test("uses the private annotation ID required by the HTML reporter", async () => {
  const info = { annotations: [] } as unknown as TestInfo;
  const page = newPage(newContext(null));
  await recordRequests(
    { page: page as unknown as Page, request: requestContext() },
    async () => {},
    info,
  );
  expect(info.annotations[0]?.type).toMatch(/^_/);
});

test("records two pages even when the context has no browser", async () => {
  const { context, page, run, samples } = fixture(null);
  await run(async () => {
    send(page, "/first");
    send(newPage(context), "/other", { failed: true });
  });
  expect(samples()).toMatchObject([
    { target: { path: "/first" }, response: 200, failed: false },
    { target: { path: "/other" }, failed: true },
  ]);
});

test("records new contexts through close and leaves earlier contexts alone", async () => {
  const previous = newContext(null);
  const browser = Object.assign(new EventEmitter(), {
    contexts: () => [previous],
  });
  const { run, samples } = fixture(browser);
  const later = newContext(browser);
  const original = later.request.fetch;
  await run(async () => {
    send(newPage(previous), "/outside");
    await previous.request.fetch("/old");
    browser.emit("context", later);
    send(newPage(later), "/new");
    await later.request.fetch("/direct");
    later.emit("close");
  });
  expect(samples()).toMatchObject([
    { target: { path: "/new", from: "page" }, response: 200 },
    { target: { path: "/direct", from: "test" }, response: 201 },
  ]);
  expect(later.eventNames()).toEqual([]);
  expect(later.request.fetch).toBe(original);
});

test("a shared request object gives one sample per call", async () => {
  const { context, page, request, run, samples } = fixture();
  context.request = page.request = request;
  const original = request.fetch;
  await run(async () => {
    await context.request.fetch("/shared");
  });
  expect(samples()).toMatchObject([
    { target: { path: "/shared" }, response: 201 },
  ]);
  expect(request.fetch).toBe(original);
});

test("keeps the page request and ignores its service worker copy", async () => {
  const { page, run, samples } = fixture();
  await run(async () => {
    send(page, "/data");
    send(page, "/data", { worker: true });
  });
  expect(samples()).toMatchObject([{ target: { path: "/data" } }]);
});

test("a failing test removes every listener and restores every fetch", async () => {
  const browser = new EventEmitter();
  const { context, page, request, run, samples } = fixture(browser);
  page.request = requestContext();
  const later = newContext(browser);
  const clients = [request, page.request, context.request, later.request];
  const originals = clients.map((client) => client.fetch);
  const failure = new Error("test failed");
  await expect(
    run(async () => {
      browser.emit("context", later);
      for (const [i, client] of clients.entries())
        await client.fetch("/client" + i);
      later.emit("close");
      throw failure;
    }),
  ).rejects.toBe(failure);
  for (const emitter of [browser, context, page, later])
    expect(emitter.eventNames()).toEqual([]);
  clients.forEach((client, i) => expect(client.fetch).toBe(originals[i]));
  expect(samples().map((s) => s.target.path)).toEqual([
    "/client0",
    "/client1",
    "/client2",
    "/client3",
  ]);
});
