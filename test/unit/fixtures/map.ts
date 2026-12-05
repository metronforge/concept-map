import { readFileSync } from "node:fs";
import { ResolvedMapSchema } from "../../../src/schema";

// Read rather than `import … from "*.json"`: Playwright runs this helper in
// Node ESM, which needs an import attribute for JSON; Vitest does not.
const fixture: unknown = JSON.parse(
  readFileSync(new URL("../../fixtures/map.json", import.meta.url), "utf8"),
);
export const resolvedFixture = () =>
  ResolvedMapSchema.parse(structuredClone(fixture));
