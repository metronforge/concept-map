import { expect, test as base } from "@playwright/test";
import { recordRequests } from "@metronforge/concept-map/playwright";

const test = base.extend<{ capture: void }>({
  capture: [recordRequests, { auto: true }],
});

test(
  "sign in",
  {
    annotation: { type: "guide", description: "Visible report annotation" },
  },
  async ({ page }) => {
    await page.goto("/");
    await test.step("Enter credentials", async () => {
      await page.getByLabel("Email").fill("secret-input@example.test");
      await page.getByLabel("Password").fill("secret-password-value");
      await Promise.all([
        page.waitForResponse(
          (response) => new URL(response.url()).pathname === "/session",
        ),
        page.getByRole("button", { name: "Sign in" }).click(),
      ]);
    });
    await expect(page.getByTestId("status")).toHaveText(
      "secret-expected-value",
    );
  },
);

test("wait for a ready button", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Prepare" }).click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();
  await page.getByRole("button", { name: "Continue" }).click();
});

test("request with a retry", async ({ page, request }) => {
  await page.goto("/");
  const direct = await request.get("/health?proof=secret-query-value");
  expect(direct.status()).toBe(200);
  const statuses = await page.evaluate(async () => {
    const first = await fetch("/retry?attempt=first");
    const second = await fetch("/retry?attempt=second");
    return [first.status, second.status];
  });
  expect(statuses).toEqual([503, 200]);
});

test("sign in fails", async ({ page }) => {
  await page.goto("/?proof=secret-address");
  await page.evaluate(() => {
    document.querySelector("#status")!.textContent = "secret-page-text";
  });
  await expect(page.getByTestId("status")).toHaveText("secret-failed-value", {
    timeout: 600,
  });
});

test("watch requests across pages", async ({ page, browser }) => {
  await page.goto("/");
  const opened = page.waitForEvent("popup");
  await page.evaluate(() => {
    window.open("/");
  });
  const popup = await opened;
  await popup.waitForLoadState();
  const context = await browser.newContext();
  try {
    const second = await context.newPage();
    await second.goto(page.url());
    for (const [target, path] of [
      [popup, "/popup"],
      [second, "/second"],
    ] as const) {
      const status = await target.evaluate(async (path) => {
        const reply = await fetch(path + "?token=secret-query-value", {
          headers: { "X-Proof": "secret-header-value" },
        });
        await reply.text();
        return reply.status;
      }, path);
      expect(status).toBe(200);
    }
    await expect(second.getByTestId("status")).toHaveText("Ready");
  } finally {
    await context.close();
  }
});

test("wrong visibility", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Prepare" })).toBeHidden({
    timeout: 600,
  });
});

test("yield while checking Continue", async ({ page }) => {
  await page.goto("/");
  const enabled = expect(
    page.getByRole("button", { name: "Continue" }),
  ).toBeEnabled();
  // Keep the two start times distinct on a millisecond clock.
  await new Promise((resolve) => setTimeout(resolve, 20));
  await page.getByRole("button", { name: "Prepare" }).click();
  await enabled;
});
