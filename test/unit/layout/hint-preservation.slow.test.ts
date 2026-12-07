import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema } from "../../../src/schema.js";
import type { SourceMap } from "../../../src/schema.js";
import { layout, check } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";

type Hint = NonNullable<SourceMap["layout"]>["hints"][number];
type Direction = "down" | "right";

// Missing preservation partitions in interactions/coverage.json. The first
// seven pairs have compatible witnesses in controlled-interactions/replay/summary.json.
// Pin pairs extend the sparse strength/engine/direction cells in that table.
// Relation/equality pairs target the same cells: a straight equal-size chain
// satisfies order, cross-axis alignment, midpoint and equal spacing together.
// Free/side/relation pairs use that chain too: freeing ab leaves c after a
// feasible, with ab leaving a on the forward side.
// Same-rank b/c in the fork is compatible with freeing ab or placing c after a.
// For sameRank+align, align those siblings on the reading axis instead of
// aligning the whole chain across it, which would put b and c on top of each other.
// For sameRank+between/equalSpacing, put a midway between b/c on the cross axis.
// Their reading-axis rank then remains independent of the midpoint/spacing.
const pairs = [
  ["sameRank", "side"],
  ["free", "align"],
  ["free", "between"],
  ["free", "equalSpacing"],
  ["side", "align"],
  ["side", "between"],
  ["side", "equalSpacing"],
  ["pin", "sameRank"],
  ["pin", "free"],
  ["pin", "side"],
  ["pin", "relation"],
  ["pin", "align"],
  ["pin", "between"],
  ["pin", "equalSpacing"],
  ["relation", "align"],
  ["relation", "between"],
  ["relation", "equalSpacing"],
  ["align", "between"],
  ["align", "equalSpacing"],
  ["between", "equalSpacing"],
  ["free", "side"],
  ["free", "relation"],
  ["side", "relation"],
  ["sameRank", "free"],
  ["sameRank", "relation"],
  ["sameRank", "align"],
  ["sameRank", "between"],
  ["sameRank", "equalSpacing"],
] as const;

function hint(
  kind: (typeof pairs)[number][number],
  strength: "preferred" | "required",
  direction: Direction,
): Hint {
  const axis = direction === "down" ? "y" : "x";
  switch (kind) {
    case "pin":
      // One anchor leaves the relative constraints feasible by translation.
      return { kind, node: "a", at: [500, 500], strength };
    case "relation":
      return {
        kind,
        node: "c",
        of: "a",
        side: direction === "down" ? "below" : "right",
        exact: false,
        strength,
      };
    case "sameRank":
      return { kind, nodes: ["b", "c"], strength };
    case "free":
      return { kind, edge: "ab", strength };
    case "side":
      return {
        kind,
        edge: "ab",
        end: "from",
        side: direction === "down" ? "bottom" : "right",
        strength,
      };
    case "align":
      return {
        kind,
        nodes: ["a", "b", "c"],
        same: direction === "down" ? "x" : "y",
        anchor: "centre",
        strength,
      };
    case "between":
      return {
        kind,
        node: "b",
        of: ["a", "c"],
        axes: [axis],
        at: [1, 2],
        strength,
      };
    case "equalSpacing":
      return { kind, nodes: ["a", "b", "c"], axis, strength };
  }
}

function source(direction: Direction, fork: boolean, label: string): SourceMap {
  const edges = fork
    ? { ab: { from: "a", to: "b" }, ac: { from: "a", to: "c" } }
    : { ab: { from: "a", to: "b" }, bc: { from: "b", to: "c" } };
  return SourceMapSchema.parse({
    format: 3,
    id: "preservation",
    title: "Compatible hints",
    direction,
    layers: { work: { label: "Work" } },
    // Equal sizes make the midpoint and equal-spacing constraints compatible.
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id) => [id, { label, layer: "work" }]),
    ),
    edges,
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b", "c"],
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  });
}

async function outcomes(map: SourceMap, engine: typeof dagreEngine) {
  const diagnostics: UnsupportedHint[] = [];
  const drawing = await layout(map, engine, {
    onUnsupportedHints: (hints) => diagnostics.push(...hints),
  });
  const report = check(map, drawing);
  for (const h of map.layout!.hints) {
    if (h.kind !== "pin" || h.strength !== "required") continue;
    const [x, y, width, height] = drawing.nodes[h.node].box;
    // Independent coordinate oracle: do not trust the checker's pin verdict.
    expect([x + width / 2, y + height / 2]).toEqual([500, 500]);
  }
  return map.layout!.hints.map((_, index) => {
    const path = `layout.hints[${index}]`;
    const verdict = report.constraints.find((c) => c.path === path);
    expect(verdict, path).toBeDefined();
    return {
      holds: verdict!.holds,
      reasons: diagnostics
        .filter((h) => h.path === path)
        .map((h) => h.reason ?? "unsupported")
        .sort(),
    };
  });
}

for (const pair of pairs)
  for (const engine of [dagreEngine, elkEngine])
    for (const direction of ["down", "right"] as const)
      for (const first of ["preferred", "required"] as const)
        for (const second of ["preferred", "required"] as const) {
          const hints: Hint[] = [
            hint(pair[0], first, direction),
            pair[0] === "sameRank" && pair[1] === "align"
              ? {
                  kind: "align",
                  nodes: ["b", "c"],
                  same: direction === "down" ? "y" : "x",
                  anchor: "centre",
                  strength: second,
                }
              : hint(pair[1], second, direction),
          ];
          if (pair[0] === "sameRank") {
            const axis = direction === "down" ? "x" : "y";
            if (hints[1].kind === "between")
              hints[1] = {
                ...hints[1],
                node: "a",
                of: ["b", "c"],
                axes: [axis],
              };
            if (hints[1].kind === "equalSpacing")
              hints[1] = { ...hints[1], nodes: ["b", "a", "c"], axis };
          }
          // Required side hints are unsupported by dagre, even in isolation.
          if (
            engine === dagreEngine &&
            hints.some((h) => h.kind === "side" && h.strength === "required")
          )
            continue;
          // FORMAT's composition exception: with preferred pins, free hints
          // go to the engine; neither engine supports rank exclusion there.
          if (pair[0] === "pin" && first === "preferred" && pair[1] === "free")
            continue;
          // Catches a composition pass that loses an accepted hint or changes
          // its diagnostic. Compare each hint in both insertion orders.
          test(`${pair.join("+")}/${engine.name}/${direction}/${first}+${second}: compatible hints preserve verdicts and reasons`, async () => {
            await fc.assert(
              fc.asyncProperty(
                fc.stringMatching(/^[A-Z]{1,8}$/),
                async (label) => {
                  const base = source(
                    direction,
                    hints.some((h) => h.kind === "sameRank"),
                    label,
                  );
                  const run = (hs: Hint[]) =>
                    outcomes({ ...base, layout: { hints: hs } }, engine);
                  const [a] = await run([hints[0]]);
                  const [b] = await run([hints[1]]);
                  // Unsupported side preferences can miss in isolation.
                  // Supported hints have literal verdicts, preventing two
                  // equally broken runs from passing by comparison alone.
                  for (const [index, result] of [a, b].entries()) {
                    if (pair[index] === "side" && engine === dagreEngine)
                      expect(typeof result.holds).toBe("boolean");
                    else
                      expect(result.holds).toBe(
                        pair[index] === "free" ||
                          (pair[index] === "pin" &&
                            hints[index].strength === "preferred")
                          ? null
                          : true,
                      );
                  }
                  expect(a.reasons).toEqual(
                    pair[0] === "side" && engine === dagreEngine
                      ? ["unsupported"]
                      : [],
                  );
                  expect(b.reasons).toEqual(
                    pair[1] === "side" && engine === dagreEngine
                      ? ["unsupported"]
                      : [],
                  );
                  expect(await run(hints)).toEqual([a, b]);
                  expect(await run([hints[1], hints[0]])).toEqual([b, a]);
                },
              ),
              { numRuns: 5, seed: 229 },
            );
          });
        }
