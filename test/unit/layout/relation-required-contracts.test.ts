import { expect, test } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { layout, check } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

function source(mode: "free edge" | "self-loop" | "ordinary edge") {
  const selfLoop = mode === "self-loop";
  const edge = selfLoop ? "loop" : "ab";
  return SourceMapSchema.parse({
    format: 3,
    id: "required-contracts",
    title: "Required contracts",
    layers: { service: { label: "Service" } },
    nodes: {
      a: { label: "A", layer: "service" },
      b: { label: "B", layer: "service" },
    },
    edges: { [edge]: { from: "a", to: selfLoop ? "a" : "b" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b"],
            edges: [edge],
          },
        ],
      },
    ],
    layout: {
      hints: [
        {
          kind: "side",
          edge,
          end: "from",
          side: selfLoop ? "top" : "right",
          strength: "required",
        },
        {
          kind: "side",
          edge,
          end: "to",
          side: selfLoop ? "top" : "left",
          strength: "required",
        },
        ...(mode === "ordinary edge"
          ? []
          : [{ kind: "free", edge, strength: "required" }]),
        { kind: "pin", node: "a", at: [200, 200], strength: "required" },
        {
          kind: "relation",
          node: "b",
          side: "right",
          of: "a",
          gap: 120,
          exact: true,
          strength: "required",
        },
      ],
    },
  });
}

for (const mode of ["free edge", "self-loop", "ordinary edge"] as const)
  for (const widthEm of [undefined, 39]) {
    const name = `${mode}/${widthEm ?? "natural"}`;
    test(`elk/${name}: preserve required sides, free routing, pins and relations`, async () => {
      const map = source(mode);
      const saved = structuredClone(map);
      const dropped: UnsupportedHint[] = [];
      const resolved = await layout(map, elkEngine, {
        intent: false,
        widthEm,
        onUnsupportedHints: (hints) => dropped.push(...hints),
      });
      const report = check(map, resolved);
      expect(report.constraints.map((c) => [c.kind, c.holds])).toEqual([
        ["side", true],
        ["side", true],
        // Rank exclusion cannot be inferred from a drawing.
        ...(mode === "ordinary edge" ? [] : [["free", null]]),
        ["pin", true],
        ["relation", true],
      ]);
      const [x, y, w, h] = resolved.nodes.a.box;
      expect([x + w / 2, y + h / 2]).toEqual([200, 200]);
      expect(resolved.nodes.b.box[0] - x - w).toBe(120);
      expect(resolved.edges[mode === "self-loop" ? "loop" : "ab"].path).toMatch(
        /^M/,
      );
      expect(report.hard).toBe(0);
      expect(dropped).toEqual([]);
      expect(map).toEqual(saved);
    });
    test(`dagre/${name}: refuse required sides before relation routing`, async () => {
      await expect(
        layout(source(mode), dagreEngine, { widthEm }),
      ).rejects.toMatchObject({
        kind: "unsupported-constraints",
        message: expect.stringMatching(
          /layout\.hints\[0\].*side.*from.*(?:top|right)/s,
        ),
      });
    });
  }
