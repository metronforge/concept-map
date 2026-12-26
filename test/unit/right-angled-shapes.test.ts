import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { dagreEngine } from "../../src/layout/dagre.js";
import { routeLineScores } from "../../src/layout/route/shared-lines.js";
import { check, layout } from "../../src/layout/index.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { SourceMapSchema } from "../../src/schema.js";
import { distance, outline, shape } from "../../src/schema/outline.js";

test.each(["agent/map", "door/shapes", "door/map"])(
  "routes %s to the actual outline",
  async (id) => {
    const source = SourceMapSchema.parse(
      JSON.parse(readFileSync(`examples/${id}.json`, "utf8")),
    );
    const before = await layout(source, dagreEngine);
    const input = SourceMapSchema.parse({
      ...source,
      layout: { ...source.layout, routing: "right-angled" },
    });
    const result = await layout(input, dagreEngine);
    expect(result.nodes).toEqual(before.nodes);
    expect(check(input, result).hard).toBe(0);
    expect(routeLineScores(result.edges).shared).toEqual([]);
    for (const edge of Object.values(result.edges)) {
      const [points] = polylines(edge.path, true);
      for (const [i, [x, y]] of points.slice(1).entries())
        expect(x === points[i][0] || y === points[i][1]).toBe(true);
      for (const [id, at] of [
        [edge.from, points[0]],
        [edge.to, points.at(-1)!],
      ] as const) {
        const node = result.nodes[id];
        const kind = shape(result, node);
        if (kind)
          expect(
            Math.abs(distance(outline(kind, node.box), at)),
          ).toBeLessThanOrEqual(0.5);
      }
    }
  },
);
