import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests live outside the source build's include pattern.
export const resolve = {
  alias: { "@src": fileURLToPath(new URL("./src", import.meta.url)) },
};

// The fast unit suite. `npm test` runs it and it must finish within
// 75 seconds (see scripts/check-test-budget.mjs). Slow files are named
// `*.slow.test.ts` and run through vitest.slow.config.ts.
export default defineConfig({
  resolve,
  test: {
    include: ["test/unit/**/*.test.ts", "test/dsl/**/*.test.ts"],
    exclude: ["test/unit/**/*.slow.test.ts", "**/node_modules/**"],
    environment: "node",
    // Property tests can exceed the 5 s default under shared CPU load.
    testTimeout: 20_000,
  },
});
