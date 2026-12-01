import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    // Property tests can exceed the 5 s default under shared CPU load.
    testTimeout: 20_000,
  },
});
