import { expect, test } from "vitest";
import { bookMaps, sketchSource } from "../../../scripts/comparison/maps.mjs";
import { layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { statedHints } from "../../../src/layout/hints";
import { restoreResponsiveFree } from "../../../src/layout/responsive-free";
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

test.each([
  // Since a feeding arrow keeps its rank, dagre can route `request` freely;
  // `input` is still refused there.
  ["dagre", "1-1", dagreEngine, "input"],
  ["elk", "1-1", elkEngine, "request"],
  ["elk", "6-1", elkEngine, "start"],
] as const)(
  "%s: the dropped no-pin free hint in %s does not change narrow geometry",
  async (_, id, engine, edge) => {
    const source = sketchSource(
      bookMaps().find((map) => map.id === id)!.manual,
    );
    source.layout!.hints = [];
    const plain = await layout(source, engine, { widthEm: 30 });
    const map = structuredClone(source);
    map.layout!.hints.push({ kind: "free", edge, strength: "preferred" });
    const dropped: string[] = [];
    const result = await layout(map, engine, {
      widthEm: 30,
      onUnsupportedHints: (hints) =>
        dropped.push(
          ...hints.flatMap((hint) =>
            hint.kind === "free" ? [`${hint.edge}:${hint.reason}`] : [],
          ),
        ),
    });
    expect(dropped).toContain(`${edge}:unsupported`);
    expect(drawing(result) === drawing(plain)).toBe(true);
  },
);

test("responsive retry retains later hint identities through two free drops", async () => {
  const source = sketchSource(
    bookMaps().find((map) => map.id === "1-1")!.manual,
  );
  const [first, second] = Object.keys(source.edges);
  const plain = await layout({ ...source, layout: { hints: [] } }, dagreEngine);
  source.layout!.hints = [
    { kind: "free", edge: first, strength: "preferred" },
    { kind: "free", edge: second, strength: "preferred" },
    {
      kind: "sameRank",
      nodes: Object.keys(source.nodes).slice(0, 2),
      strength: "preferred",
    },
  ];
  const [initial] = statedHints(source);
  const seen: string[][] = [];
  const result = await restoreResponsiveFree(
    source,
    { resolved: plain, hints: [{ ...initial, reason: "unsupported" }] },
    async (retry) => {
      const hints = statedHints(retry);
      seen.push(hints.map(({ path }) => path));
      const [hint] = hints;
      return {
        resolved: plain,
        hints: [{ ...hint, reason: "unsupported", conflicts: [hint.path] }],
      };
    },
  );
  expect(seen).toEqual([
    ["layout.hints[1]", "layout.hints[2]"],
    ["layout.hints[2]"],
  ]);
  expect(result.hints.map(({ path, conflicts }) => [path, conflicts])).toEqual([
    ["layout.hints[0]", undefined],
    ["layout.hints[1]", ["layout.hints[1]"]],
    ["layout.hints[2]", ["layout.hints[2]"]],
  ]);
  expect(result.resolved.layout).toEqual(source.layout);
});
