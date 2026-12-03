import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, check } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

function source(direction: "down" | "right", hints: unknown[]) {
  return SourceMapSchema.parse({
    format: 3,
    id: "atomic-preferences",
    title: "Atomic preferences",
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
  for (const direction of ["down", "right"] as const) {
    for (const kind of ["between", "align", "equalSpacing", "sameRank"])
      test(`${name}/${direction}/${kind}: rejected hints leave no rows on either axis`, async () => {
        const rank = direction === "down" ? "y" : "x";
        const candidate =
          kind === "between"
            ? { kind, node: "b", of: ["a", "c"], axes: ["x", "y"] }
            : kind === "align"
              ? { kind, nodes: ["a", "b", "c"], same: rank, anchor: "start" }
              : kind === "equalSpacing"
                ? { kind, nodes: ["c", "b", "a"], axis: rank }
                : { kind, nodes: ["a", "b", "c"] };
        const map = source(direction, [
          { kind: "pin", node: "a", at: [100, 100], strength: "required" },
          { kind: "pin", node: "c", at: [500, 500], strength: "required" },
          // The cross-axis bound contradicts one axis of the midpoint;
          // the pinned ends contradict alignment and the same-rank group.
          {
            kind: "relation",
            node: "b",
            of: "c",
            side: direction === "down" ? "right" : "below",
            gap: 64,
            strength: "required",
          },
          { ...candidate, strength: "preferred" },
          { kind: "sameRank", nodes: ["b", "c"], strength: "preferred" },
        ]);
        const dropped: UnsupportedHint[] = [];
        const resolved = await layout(map, engine, {
          intent: false,
          widthEm: 24,
          onUnsupportedHints: (h) => dropped.push(...h),
        });
        const verdicts = check(map, resolved).constraints;
        expect(
          verdicts
            .filter((c) => c.strength === "required")
            .every((c) => c.holds),
        ).toBe(true);
        expect(verdicts.find((c) => c.path === "layout.hints[3]")?.holds).toBe(
          false,
        );
        expect(verdicts.find((c) => c.path === "layout.hints[4]")?.holds).toBe(
          true,
        );
        expect(dropped).toEqual([
          expect.objectContaining({
            path: "layout.hints[3]",
            reason: "contradiction",
            conflicts: expect.arrayContaining(["layout.hints[3]"]),
          }),
        ]);
      });
  }
