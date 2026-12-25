import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
import { SourceMapSchema } from "../../../src/schema";
import { layoutNarrow, check } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { viewport } from "../../../src/schema/viewport";

for (const id of ["coffee", "door", "gcd", "agent"])
  test.each([22, 24, 26])(
    `${id} clears arrow numbers at %i em`,
    async (width) => {
      const source = SourceMapSchema.parse(
        JSON.parse(readFileSync(`examples/${id}/map.json`, "utf8")),
      );
      let map = await layoutNarrow(source, dagreEngine, width);
      if (!map) {
        const panel = structuredClone(source);
        for (const edge of Object.values(panel.edges)) delete edge.label;
        map = await layoutNarrow(panel, dagreEngine, width);
      }
      expect(map).toBeDefined();
      const textSize = viewport(map!.viewBox)[2] / width;
      expect(textSize).toBeGreaterThan(10.5);
      expect(check(source, map!, { textSize }).hard).toBe(0);
    },
  );
