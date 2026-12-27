import { globSync, readFileSync } from "node:fs";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema.js";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";

export async function exampleDrawings() {
  const files = globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  });
  return Promise.all(
    files.map(async (file) => {
      const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
      const resolved = ResolvedMapSchema.safeParse(raw);
      const map = resolved.success
        ? resolved.data
        : await layout(SourceMapSchema.parse(raw), dagreEngine);
      return { file, map };
    }),
  );
}
