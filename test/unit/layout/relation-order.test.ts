import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, check } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

function source(direction: "down" | "right", hints: unknown[]) {
  return SourceMapSchema.parse({
    format: 3,
    id: "ordered-preferences",
    title: "Ordered preferences",
    direction,
    layers: { service: { label: "Service" } },
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id) => [id, { label: id, layer: "service" }]),
    ),
    edges: {},
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [{ id: "show", title: "Show", text: "" }],
      },
    ],
    layout: { hints },
  });
}

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["down", "right"] as const)
    for (const widthEm of [undefined, 24])
      for (const reversed of [false, true])
        test(`${name}/${direction}/${widthEm}/${reversed}: first compatible preference wins across kinds`, async () => {
          const preferences = [
            { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
            {
              kind: "relation",
              node: "b",
              of: "a",
              side: direction === "down" ? "below" : "right",
              gap: 64,
              strength: "preferred",
            },
          ];
          if (reversed) preferences.reverse();
          const map = source(direction, [
            ...preferences,
            { kind: "pin", node: "a", at: [100, 100], strength: "required" },
          ]);
          const dropped: UnsupportedHint[] = [];
          const resolved = await layout(map, engine, {
            intent: false,
            widthEm,
            onUnsupportedHints: (h) => dropped.push(...h),
          });
          const verdicts = check(map, resolved).constraints;
          for (const [i, holds] of [true, false, true].entries())
            expect(
              verdicts.find((c) => c.path === `layout.hints[${i}]`)?.holds,
            ).toBe(holds);
          expect(dropped).toEqual([
            expect.objectContaining({
              path: "layout.hints[1]",
              reason: "contradiction",
              conflicts: expect.arrayContaining([
                "layout.hints[0]",
                "layout.hints[1]",
              ]),
            }),
          ]);
        });
