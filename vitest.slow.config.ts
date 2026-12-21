import { defineConfig } from "vitest/config";
import { resolve } from "./vitest.config.js";

// Slow suite: whole-map layout runs, long property tests and the
// architecture scan. Run with `npm run test:slow`; CI runs it beside the fast
// suite. It has no time budget.
export default defineConfig({
  resolve,
  test: {
    include: ["test/unit/**/*.slow.test.ts"],
    environment: "node",
    testTimeout: 60_000,
  },
});
