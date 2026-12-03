import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import {
  layout,
  check,
  isStatedRelationsError,
} from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

function source(direction: "down" | "right", hints: unknown[]) {
  return SourceMapSchema.parse({
    format: 3,
    id: "priority",
    title: "Priority",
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
    layout: { hints },
  });
}

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["down", "right"] as const)
    for (const reversed of [false, true])
      for (const required of ["sameRank", "relation"] as const)
        test(`${name}/${direction}/${reversed}/${required}: required geometry wins across hint kinds`, async () => {
          const hints = [
            {
              kind: "sameRank",
              nodes: ["a", "b"],
              strength: required === "sameRank" ? "required" : "preferred",
            },
            {
              kind: "relation",
              node: "b",
              of: "a",
              side: direction === "down" ? "below" : "right",
              gap: 64,
              strength: required === "relation" ? "required" : "preferred",
            },
          ];
          if (reversed) hints.reverse();
          const map = source(direction, hints);
          const dropped: UnsupportedHint[] = [];
          const resolved = await layout(map, engine, {
            intent: false,
            widthEm: 24,
            onUnsupportedHints: (h) => dropped.push(...h),
          });
          expect(
            check(map, resolved)
              .constraints.filter((c) => c.strength === "required")
              .every((c) => c.holds === true),
          ).toBe(true);
          const axis = direction === "down" ? 1 : 0;
          if (required === "relation")
            expect(
              resolved.nodes.b.box[axis] -
                resolved.nodes.a.box[axis] -
                resolved.nodes.a.box[axis + 2],
            ).toBeGreaterThanOrEqual(64);
          else
            expect(resolved.nodes.b.box[axis]).toBe(resolved.nodes.a.box[axis]);
          expect(dropped).toEqual([
            expect.objectContaining({
              kind: required === "relation" ? "sameRank" : "relation",
              reason: "contradiction",
              conflicts: expect.arrayContaining([
                "layout.hints[0]",
                "layout.hints[1]",
              ]),
            }),
          ]);
        });

for (const direction of ["down", "right"] as const)
  test(`${direction}: genuinely inconsistent required geometry has a source certificate`, async () => {
    const map = source(direction, [
      { kind: "sameRank", nodes: ["a", "b"], strength: "required" },
      {
        kind: "relation",
        node: "b",
        of: "a",
        side: direction === "down" ? "below" : "right",
        gap: 64,
        strength: "required",
      },
    ]);
    const error = await layout(map, dagreEngine).catch((e: unknown) => e);
    expect(isStatedRelationsError(error)).toBe(true);
    if (!isStatedRelationsError(error)) return;
    expect(error.data.status).toBe("contradiction");
    expect(error.data.paths).toEqual(
      expect.arrayContaining(["layout.hints[0]", "layout.hints[1]"]),
    );
  });

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["down", "right"] as const)
    test(`${name}/${direction}: reconsider same-rank preferences after required relations`, async () => {
      const base = source(direction, []);
      const map = SourceMapSchema.parse({
        ...base,
        nodes: { ...base.nodes, c: { label: "C", layer: "service" } },
        layout: {
          hints: [
            { kind: "pin", node: "a", at: [0, 0], strength: "required" },
            { kind: "pin", node: "c", at: [200, 200], strength: "required" },
            { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
            { kind: "sameRank", nodes: ["b", "c"], strength: "preferred" },
            {
              kind: "relation",
              node: "b",
              of: "a",
              side: direction === "down" ? "below" : "right",
              gap: 64,
              strength: "required",
            },
          ],
        },
      });
      const dropped: UnsupportedHint[] = [];
      const resolved = await layout(map, engine, {
        intent: false,
        widthEm: 24,
        onUnsupportedHints: (hints) => dropped.push(...hints),
      });
      expect(
        check(map, resolved)
          .constraints.filter((c) => c.strength === "required")
          .every((c) => c.holds === true),
      ).toBe(true);
      const axis = direction === "down" ? 1 : 0;
      expect(resolved.nodes.b.box[axis]).toBe(resolved.nodes.c.box[axis]);
      expect(dropped).toEqual([
        expect.objectContaining({
          path: "layout.hints[2]",
          reason: "contradiction",
          conflicts: expect.arrayContaining([
            "layout.hints[2]",
            "layout.hints[4]",
          ]),
        }),
      ]);
    });
