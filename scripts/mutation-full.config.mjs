import { homedir } from "node:os";
import { join } from "node:path";
import baseline from "../stryker.config.json" with { type: "json" };

const output = join(homedir(), ".cache", "concept-map-mutation");

export default {
  ...baseline,
  mutate: [
    "src/layout/stages/**/*.ts",
    "src/layout/relations/**/*.ts",
    "src/layout/math/**/*.ts",
    "src/layout/routing-defects.ts",
    "src/layout/inspect-routes.ts",
    "src/schema/references.ts",
    "src/render/url.ts",
  ],
  incremental: true,
  incrementalFile: join(output, "incremental.json"),
  jsonReporter: { fileName: join(output, "mutation.json") },
  htmlReporter: { fileName: join(output, "mutation.html") },
};
