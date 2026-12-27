import { EventEmitter } from "node:events";
import type { APIRequestContext, Page, TestInfo } from "@playwright/test";
import { expect, test } from "vitest";
import { recordRequests } from "../../../src/playwright/fixture.js";

function requestContext() {
  return { fetch: async () => {} } as unknown as APIRequestContext;
}

test("records only fetch and XHR and marks the report annotation private", async () => {
  const page = Object.assign(new EventEmitter(), { request: requestContext() });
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
        const request = {
          method: () => "GET",
          url: () => "/" + type,
          resourceType: () => type,
        };
        page.emit("request", request);
        page.emit("response", { request: () => request, status: () => 200 });
        page.emit("requestfinished", request);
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
  const page = Object.assign(new EventEmitter(), { request: requestContext() });
  await recordRequests(
    { page: page as unknown as Page, request: requestContext() },
    async () => {},
    info,
  );
  expect(info.annotations[0]?.type).toMatch(/^_/);
});
