import { globSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { elkEngine } from "../../src/layout/elk";
import { planFlow } from "../../src/model/flow";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema";
import { distance, mark, outline, shape } from "../../src/schema/outline";

for (const file of globSync("examples/**/map.json")) {
  const input = JSON.parse(readFileSync(file, "utf8"));
  if (!input.scenarios.some((s: { flow?: unknown[] }) => s.flow?.length))
    continue;
  for (const engine of input.viewBox ? [undefined] : [dagreEngine, elkEngine])
    test(`every pause clears all labelled nodes in ${file} (${engine?.name ?? "authored"})`, async () => {
      const map = engine
        ? await layout(SourceMapSchema.parse(input), engine)
        : ResolvedMapSchema.parse(input);
      for (const scenario of map.scenarios.keys()) {
        const { segments } = planFlow(map, scenario, { length: () => 60 });
        for (const segment of segments) {
          if (segment.type !== "pause") continue;
          for (const node of Object.values(map.nodes)) {
            const kind = shape(map, node);
            if (mark(kind) || !node.label) continue;
            const depth = distance(outline(kind, node.box), segment.at);
            expect(
              depth,
              `${scenario} at ${segment.at} near ${node.label}`,
            ).toBeGreaterThanOrEqual(-1);
          }
        }
      }
    });
}
