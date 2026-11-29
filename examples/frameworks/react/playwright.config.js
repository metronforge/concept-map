import { defineConfig } from "@playwright/test";

const port = Number(process.env.CONCEPT_MAP_TEST_PORT ?? 4391);
export default defineConfig({
  testDir: ".",
  testMatch: "example.spec.js",
  use: { baseURL: `http://127.0.0.1:${port}` },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});
