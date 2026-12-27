import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "attempts.spec.ts",
  workers: 1,
  retries: 0,
  reporter: [
    ["list"],
    [
      fileURLToPath(import.meta.resolve("@metronforge/concept-map/playwright")),
      { outputDir: process.env.CMAP_DRAFT_RUNS },
    ],
    [
      "html",
      {
        open: "never",
        outputFolder: join(process.env.CMAP_DRAFT_RUNS ?? ".", "html"),
      },
    ],
  ],
  use: { baseURL: process.env.CMAP_DRAFT_URL },
});
