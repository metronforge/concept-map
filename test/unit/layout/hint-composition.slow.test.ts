import { expect, test } from "vitest";
import { layout, check } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

// Book map 2-4 as a sketch: 11 preferred pins.
const sketch = async () => {
  const { bookMaps, sketchSource } =
    await import("../../../scripts/comparison/maps.mjs");
  return sketchSource(
    bookMaps().find((b: { id: string }) => b.id === "2-4")!.manual,
  );
};
const run = async (
  map: Awaited<ReturnType<typeof sketch>>,
  engine: typeof dagreEngine,
) => {
  const dropped: UnsupportedHint[] = [];
  const resolved = await layout(map, engine, {
    onUnsupportedHints: (h) => dropped.push(...h),
  });
  return { resolved, dropped, report: check(map, resolved) };
};

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const) {
  test(`${name}: a preferred hint that layout drops leaves the other hints alone`, async () => {
    const base = await sketch();
    const plain = await run(base, engine);
    const extra = {
      kind: "sameRank",
      nodes: ["call", "scroll"],
      strength: "preferred",
    };
    const withExtra = await run(
      { ...base, layout: { hints: [...base.layout.hints, extra] } },
      engine,
    );
    const path = `layout.hints[${base.layout.hints.length}]`;
    expect(withExtra.dropped.map((h) => [h.path, h.reason])).toEqual([
      [path, "contradiction"],
    ]);
    expect(withExtra.dropped.filter((h) => h.kind === "pin")).toEqual([]);
    const pins = (r: typeof plain) =>
      r.report.constraints.filter((c) => c.kind === "pin");
    expect(pins(withExtra)).toEqual(pins(plain));
    expect(withExtra.resolved.nodes).toEqual(plain.resolved.nodes);
  });

  test(`${name}: a required pin stays placed next to preferred hints of any kind`, async () => {
    const base = await sketch();
    const [first, ...rest] = base.layout.hints;
    const required = { ...first, strength: "required" };
    for (const extra of [
      [],
      [{ kind: "free", edge: "request", strength: "preferred" }],
      [{ kind: "sameRank", nodes: ["call", "scroll"], strength: "preferred" }],
      [
        {
          kind: "relation",
          node: "retry",
          side: "below",
          of: "call",
          exact: false,
          strength: "preferred",
        },
      ],
    ]) {
      const map = { ...base, layout: { hints: [required, ...rest, ...extra] } };
      const { report, dropped } = await run(map, engine);
      const pin = report.constraints.find((c) => c.path === "layout.hints[0]");
      expect(pin?.holds, JSON.stringify(extra)).toBe(true);
      expect(dropped.filter((h) => h.kind === "pin")).toEqual([]);
    }
  });
}
