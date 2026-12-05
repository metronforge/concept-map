import { defineConfig } from "vitest/config";
// Fast and slow suites together, for mutation testing.
export default defineConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 20_000,
  },
});
