import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { checkRecordedReplays } from "./playwright-replay.js";
import { runFile } from "../../src/schema/playwright-run.js";

const run = promisify(execFile);
const page = `<!doctype html><title>Sign in</title>
<label>Email <input type="email"></label>
<label>Password <input type="password"></label>
<button id="sign">Sign in</button>
<p data-testid="status" id="status">Ready</p>
<button id="prepare">Prepare</button>
<button id="continue" disabled>Continue</button>
<script>
  document.querySelector('#sign').onclick = () => {
    document.querySelector('#status').textContent = 'secret-expected-value';
    void fetch('/session?token=secret-query-value');
  };
  document.querySelector('#prepare').onclick = () => setTimeout(() => {
    document.querySelector('#continue').disabled = false;
  }, 750);
</script>`;

function site(folder: string) {
  return createServer((req, res) => {
    switch (req.url?.split("?")[0]) {
      case "/":
        res.writeHead(200, { "content-type": "text/html" }).end(page);
        break;
      case "/report":
        res
          .writeHead(200, { "content-type": "text/html" })
          .end(readFileSync(join(folder, "html", "index.html")));
        break;
      case "/retry":
        res.writeHead(req.url.endsWith("=first") ? 503 : 200).end();
        break;
      default:
        res.writeHead(200).end();
    }
  });
}

async function capture(folder: string, address: string) {
  try {
    await run(
      process.execPath,
      [
        "node_modules/playwright/cli.js",
        "test",
        "--config",
        "test/playwright-run/config.ts",
      ],
      {
        env: {
          ...process.env,
          CMAP_DRAFT_URL: address,
          CMAP_DRAFT_RUNS: folder,
        },
      },
    );
    throw new Error("The inner Playwright run should have two failed tests.");
  } catch (error) {
    if (!(error instanceof Error) || !("code" in error) || error.code !== 1)
      throw error;
  }
  return readdirSync(folder)
    .filter((file) => file.endsWith(".json"))
    .sort();
}

async function draftAndCheck(file: string, output: string) {
  const cli = "dist/dsl/cli.js";
  await run(process.execPath, [cli, "draft", file, "-o", output]);
  for (const args of [
    ["check"],
    ["check", "--all-orders"],
    ["check", "--drawing"],
    ["fmt", "--check"],
  ])
    await run(process.execPath, [cli, ...args, output]);
  return readFileSync(output, "utf8");
}

async function checkAttempts(folder: string, files: string[]) {
  const drafts = await Promise.all(
    files.map(async (name) => {
      const file = join(folder, name);
      expect(readFileSync(file, "utf8")).not.toMatch(
        /secret-|127\.0\.0\.1|\?attempt=/,
      );
      return draftAndCheck(file, file.replace(/\.json$/, ".cmp"));
    }),
  );
  checkOverlap(drafts);
  const [retry, signIn, failed, waiting] = drafts;
  const retryRun = runFile.parse(
    JSON.parse(readFileSync(join(folder, files[0]!), "utf8")),
  );
  expect(retryRun.events).toContainEqual(
    expect.objectContaining({
      action: "call",
      target: { method: "GET", path: "/health", from: "test" },
      response: 200,
    }),
  );
  expect(
    retryRun.events.flatMap((event) =>
      event.action === "call" && event.target.from === "page"
        ? [event.target.path]
        : [],
    ),
  ).toEqual(["/retry", "/retry"]);
  expect(retry).toContain('"GET /health answers 200"');
  expect(retry).toContain("The page sent GET /retry (503), GET /retry (200)");
  expect(signIn).toContain("Enter credentials (fill Email → fill Password");
  expect(signIn).toContain('end "status has the expected text"');
  expect(drafts[5]).toContain('actual "Prepare is shown"');
  expect(failed).toContain('actual "status does not have the expected text"');
  expect(failed).toContain('end "Expected: status has the expected text"');
  expect(waiting).toContain("Took ");
  expect(waiting).toContain('"Continue is enabled"');
  for (const draft of drafts) expect(draft).not.toMatch(/secret-|127\.0\.0\.1/);
}

function checkOverlap(drafts: string[]) {
  expect(drafts[6]).toContain(
    String.raw`The check \"Continue is enabled\" ran beside \"click Prepare\". Is an await missing?`,
  );
  for (const draft of drafts.slice(0, 6))
    expect(draft).not.toContain("ran beside");
}

function checkOtherPages(file: string) {
  const attempt = runFile.parse(JSON.parse(readFileSync(file, "utf8")));
  expect(attempt.status).toBe("passed");
  expect(attempt.pageRequests).toBe(true);
  expect(
    attempt.events.flatMap((event) =>
      event.action === "call" ? [event.target] : [],
    ),
  ).toEqual([
    { method: "GET", path: "/popup", from: "page" },
    { method: "GET", path: "/second", from: "page" },
  ]);
}

async function checkHtmlReport(page: Page, address: string) {
  await page.goto(address + "/report");
  await page.getByText("sign in", { exact: true }).click();
  await expect(page.getByText(/Visible report annotation/)).toBeVisible();
  await expect(page.getByText(/concept-map:requests:v1/)).toHaveCount(0);
}

test.skip(
  ({ browserName }) => browserName !== "chromium",
  "The nested recorder test runs once in Chromium.",
);

test("drafts and checks seven real Playwright attempts", async ({ page }) => {
  test.setTimeout(90_000);
  const folder = mkdtempSync(join(tmpdir(), "concept-map-runs-"));
  const server = site(folder);
  server.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("No test server address.");
    const url = `http://127.0.0.1:${address.port}`;
    const files = await capture(folder, url);
    expect(files).toHaveLength(7);
    checkOtherPages(join(folder, files[4]!));
    await checkAttempts(folder, files);
    await checkRecordedReplays(folder, files[1]!, files[2]!);
    await checkHtmlReport(page, url);
  } finally {
    server.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
