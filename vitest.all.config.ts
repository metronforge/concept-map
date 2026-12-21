import { defineConfig } from "vitest/config";
import { resolve } from "./vitest.config.js";

// Fast and slow suites together, for mutation testing.
export default defineConfig({
  resolve,
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 20_000,
  },
});
