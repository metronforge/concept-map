import { expect, test } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { elkEngine } from "../../../src/layout/elk";

// On a map with preferred pins, a preferred free arrow goes to the engine,
// and the built-in engines cannot honour it. Dropping it must leave the
// drawing exactly as if the hint were absent; only the echoed source hints
// in `layout` differ.
const drawing = (map: object) => JSON.stringify({ ...map, layout: undefined });

test.each([
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)(
  "%s: a dropped preferred free arrow does not change a sketch drawing",
  async (_, engine) => {
    for (const id of ["1-1", "2-4"]) {
      const source = sketchSource(bookMaps().find((m) => m.id === id)!.manual);
      const plain = await layout(structuredClone(source), engine);
      for (const edge of Object.keys(source.edges).slice(0, 2)) {
        const map = structuredClone(source);
        map.layout!.hints.push({ kind: "free", edge, strength: "preferred" });
        const dropped: string[] = [];
        const result = await layout(map, engine, {
          onUnsupportedHints: (hints) =>
            dropped.push(
              ...hints.flatMap((h) =>
                h.kind === "free" ? [`${h.edge}:${h.reason}`] : [],
              ),
            ),
        });
        expect(dropped).toContain(`${edge}:unsupported`);
        expect(drawing(result)).toBe(drawing(plain));
      }
    }
  },
  120_000,
);
