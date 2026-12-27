import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const folder = process.env.CMAP_DRAFT_RUNS ?? "test-results/playwright-draft";

export default defineConfig({
  testDir: ".",
  testMatch: "attempts.spec.ts",
  workers: 1,
  retries: 0,
  outputDir: join(folder, "attempt-artifacts"),
  reporter: [
    ["list"],
    [
      fileURLToPath(import.meta.resolve("@metronforge/concept-map/playwright")),
      { outputDir: folder },
    ],
    [
      "html",
      {
        open: "never",
        outputFolder: join(folder, "html"),
      },
    ],
  ],
  use: { baseURL: process.env.CMAP_DRAFT_URL },
});
