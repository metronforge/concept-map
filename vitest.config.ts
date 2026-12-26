import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Unit tests live outside the source build's include pattern.
export const resolve = {
  alias: { "@src": fileURLToPath(new URL("./src", import.meta.url)) },
};

const include = ["test/unit/**/*.test.ts", "test/dsl/**/*.test.ts"];
const slow = "test/unit/**/*.slow.test.ts";

// These files replace modules or globals, so each needs a worker of its own.
const replaces =
  /vi\.(mock|doMock|stubGlobal|resetModules|hoisted)|globalThis\.\w+ *=/;
const isolated = globSync(include, { cwd: import.meta.dirname })
  .filter((file) => !file.endsWith(".slow.test.ts"))
  .filter((file) =>
    replaces.test(readFileSync(new URL(file, import.meta.url), "utf8")),
  );

const shared = {
  environment: "node" as const,
  // Property tests can exceed the 5 s default under shared CPU load.
  testTimeout: 20_000,
};

// The fast unit suite. `npm test` runs it and it must finish within
// 75 seconds (see scripts/check-test-budget.mjs). Slow files are named
// `*.slow.test.ts` and run through vitest.slow.config.ts. Most of the time went
// into starting a worker per file, so files without replacements share workers.
export default defineConfig({
  test: {
    projects: [
      {
        resolve,
        test: {
          ...shared,
          name: "unit",
          isolate: false,
          include,
          exclude: [slow, "**/node_modules/**", ...isolated],
        },
      },
      {
        resolve,
        test: {
          ...shared,
          name: "isolated",
          include: isolated,
          exclude: [slow],
        },
      },
    ],
  },
});
