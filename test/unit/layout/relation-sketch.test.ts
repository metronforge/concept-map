import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, check } from "../../../src/layout/index.js";
import { resolveExistingAtWidth } from "../../../src/layout/layout.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["down", "right"] as const)
    for (const widthEm of [undefined, 24])
      for (const undone of [true, false])
        test(`${name}/${direction}/${widthEm}/${undone}: sketch selection keeps the preferences the drawing honours`, async () => {
          const map = SourceMapSchema.parse({
            format: 3,
            id: "sketch-relations",
            title: "Sketch relations",
            direction,
            layers: { service: { label: "Service" } },
            nodes: {
              a: { label: "A", layer: "service" },
              b: { label: "B", layer: "service" },
            },
            edges: {},
            scenarios: [
              {
                id: "all",
                label: "All",
                steps: [{ id: "show", title: "Show", text: "" }],
              },
            ],
            layout: {
              hints: [
                {
                  kind: "pin",
                  node: "a",
                  at: [100, 100],
                  strength: "preferred",
                },
                {
                  kind: "pin",
                  node: "b",
                  at: [300, 300],
                  strength: "preferred",
                },
                {
                  kind: "relation",
                  node: "b",
                  of: "a",
                  side:
                    direction === "down"
                      ? undone
                        ? "above"
                        : "below"
                      : undone
                        ? "left"
                        : "right",
                  gap: 64,
                  strength: "preferred",
                },
              ],
            },
          });
          const before = await resolveExistingAtWidth(
            map,
            engine,
            fontTableMeasurer,
            { intent: false, widthEm },
          );
          expect(
            check(map, before.resolved).constraints.find(
              (c) => c.path === "layout.hints[2]",
            )?.holds,
          ).toBe(true);
          expect(before.hints).toEqual([]);
          const dropped: UnsupportedHint[] = [];
          const resolved = await layout(map, engine, {
            intent: false,
            widthEm,
            onUnsupportedHints: (h) => dropped.push(...h),
          });
          const relation = check(map, resolved).constraints.find(
            (c) => c.path === "layout.hints[2]",
          );
          // A sketch proposal that would undo the relation is not taken.
          expect(relation?.holds).toBe(true);
          expect(dropped).toEqual([]);
        });

test("a preferred relation on a sketched book map survives sketch selection", async () => {
  const { bookMaps, sketchSource } =
    await import("../../../scripts/comparison/maps.mjs");
  const manual = bookMaps().find((b: { id: string }) => b.id === "2-4")!.manual;
  const base = sketchSource(manual);
  const path = `layout.hints[${base.layout.hints.length}]`;
  const map = SourceMapSchema.parse({
    ...base,
    layout: {
      hints: [
        ...base.layout.hints,
        {
          kind: "relation",
          node: "call",
          side: "right",
          of: "scroll",
          strength: "preferred",
        },
      ],
    },
  });
  const dropped: UnsupportedHint[] = [];
  const resolved = await layout(map, dagreEngine, {
    onUnsupportedHints: (h) => dropped.push(...h),
  });
  expect(
    check(map, resolved).constraints.find((c) => c.path === path)?.holds,
  ).toBe(true);
  expect(dropped.filter((h) => h.path === path)).toEqual([]);
});
