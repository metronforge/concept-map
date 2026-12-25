import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("the kitchen preview fits a 900 px window and plays offline", async ({
  page,
}, info) => {
  const file = info.outputPath("kitchen.html");
  execFileSync(process.execPath, [
    "dist/dsl/cli.js",
    "preview",
    "examples/dsl/corpus/kitchen.cmp",
    "-o",
    file,
  ]);
  await page.setViewportSize({ width: 900, height: 800 });
  await page.route("**/*", (route) => route.abort());
  await page.setContent(readFileSync(file, "utf8"));
  const diagram = page.locator("figure[data-map-fit] .map");
  await expect(diagram.locator("svg")).toBeVisible();
  await expect
    .poll(() =>
      diagram.evaluate((column) => {
        const map = column.querySelector("svg")!.getBoundingClientRect();
        const host = column.getBoundingClientRect();
        return map.left >= host.left - 1 && map.right <= host.right + 1;
      }),
    )
    .toBe(true);
  await page.locator('[data-role="next"]').click();
  await expect(page.locator('[data-seg="1"]')).toHaveAttribute(
    "aria-current",
    "step",
  );
});
