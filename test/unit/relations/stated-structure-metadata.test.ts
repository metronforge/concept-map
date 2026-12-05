import { expect, test } from "vitest";
import fc from "fast-check";
import { addStructure } from "../../../src/layout/relations/stated-structure.js";
import type {
  ModelOptions,
  Parts,
} from "../../../src/layout/relations/stated-parts.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

function rows(
  input: StatedInput,
  axis: "x" | "y",
  engine: boolean,
  deferred = new Set<string>(),
) {
  const parts: Parts = {
    anchors: [],
    system: { variables: [], anchors: [], relations: [] },
    rows: [],
    relationOrigins: new Map(),
    rowOrigins: [],
    rowIds: [],
  };
  const options: ModelOptions = {
    input,
    boxes: input.boxes,
    axis,
    engine,
    deferred,
    authored: [],
    released: new Set(),
  };
  addStructure(parts, options);
  return parts.system.relations.map((row) => ({
    ...row,
    metadata: parts.relationOrigins.get(row.id),
  }));
}

const emptyCount = fc.integer({ min: 0, max: 3 });
const scene = fc.record({
  emptyCount,
  extraTicks: fc.integer({ min: 1, max: 128 }),
  exteriorPadding: fc.integer({ min: 100, max: 999 }),
});
const lane = (id: string, nodes: string[], lead = 0, trail = 0) => ({
  id,
  nodes,
  lead,
  trail,
});
const source = (
  direction: StatedInput["direction"],
  lanes: StatedInput["lanes"],
): StatedInput => ({
  direction,
  lanes,
  boxes: {},
  pins: [],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
});

// Catch lost padding, wrong grid rounding, and conditional rows mislabeled as
// source facts. No model, measurement or origin helper builds expectations.
test("candidate lane padding and group origins follow source strength and deferred membership", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      const minimum = 32 * facts.emptyCount;
      const empties = Array.from({ length: facts.emptyCount }, (_, i) =>
        lane(`empty-${i}`, [], facts.exteriorPadding, facts.exteriorPadding),
      );
      // Half-tick numerators: below rounds UP to the minimum; equality must
      // still be structural. The positive odd delta requires grid rounding.
      const margins = [
        { halves: 0, padded: false },
        { halves: minimum * 128, padded: false },
        { halves: Math.max(0, minimum * 128 - 1), padded: false },
        { halves: minimum * 128 + facts.extraTicks * 2 - 1, padded: true },
      ];
      for (const direction of ["down", "right"] as const)
        for (const axis of ["x", "y"] as const)
          for (const engine of [false, true])
            for (const deferred of [false, true])
              for (const margin of margins) {
                const input = source(direction, [
                  lane(
                    "before",
                    [],
                    facts.exteriorPadding,
                    facts.exteriorPadding,
                  ),
                  lane("first", ["a", "b", "c"], 0, margin.halves / 512),
                  ...empties,
                  lane("last", ["d"], (3 * margin.halves) / 512),
                  lane(
                    "after",
                    [],
                    facts.exteriorPadding,
                    facts.exteriorPadding,
                  ),
                ]);
                input.sameRank = [
                  {
                    nodes: ["a", "b"],
                    path: "required-group",
                    strength: "required",
                  },
                  {
                    nodes: ["a", "c"],
                    path: "preferred-group",
                    strength: "preferred",
                  },
                ];
                const expected = [
                  {
                    id: "required-group#0",
                    from: "a",
                    to: "b",
                    kind: "equal",
                    gap: 0,
                    metadata: {
                      path: "required-group",
                      axis,
                      role: "same-rank",
                      origin: "authored",
                      strength: "required",
                      tier: "contractual",
                    },
                  },
                ];
                if (engine)
                  expected.push({
                    id: "preferred-group#0",
                    from: "a",
                    to: "c",
                    kind: "equal",
                    gap: 0,
                    metadata: {
                      path: "preferred-group",
                      axis,
                      role: "same-rank",
                      origin: "authored",
                      strength: "preferred",
                      tier: "conditional",
                    },
                  });
                const laneRows = ["a", "b", "c"].map((from) => {
                  const usePadding =
                    engine && margin.padded && !(deferred && from === "a");
                  return {
                    id: `lane:first:${from}:last:d`,
                    from,
                    to: "d",
                    kind: "minimum",
                    size: from,
                    // Integer division on generated half-ticks, independent of
                    // the compiler's floating point ceil-to-grid expression.
                    gap: usePadding
                      ? Math.floor((margin.halves + 1) / 2) / 64
                      : minimum,
                    metadata: {
                      path: facts.emptyCount
                        ? `lanes.empty-${facts.emptyCount - 1}`
                        : "lanes.last",
                      axis,
                      role: "separation",
                      origin: usePadding ? "engine" : "structural",
                      strength: usePadding ? "preferred" : "required",
                      tier: usePadding ? "conditional" : "contractual",
                    },
                  };
                });
                const rank = direction === "right" ? "x" : "y";
                expect(
                  rows(
                    input,
                    axis,
                    engine,
                    new Set(deferred ? ["lane:first:a:last:d"] : []),
                  ),
                ).toEqual(axis === rank ? [...expected, ...laneRows] : []);
              }
    }),
    { numRuns: 30 },
  );
});

// An occupied middle band contributes no empty-lane space; exterior empty
// bands contribute none to these three pairs. Check nonadjacent rows directly.
test("structural lane rows count only empty bands between their occupied endpoints", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const direction of ["down", "right"] as const) {
        const input = source(direction, [
          lane("before", [], facts.exteriorPadding, facts.exteriorPadding),
          lane("first", ["a"]),
          lane("middle", ["b"]),
          ...Array.from({ length: facts.emptyCount }, (_, i) =>
            lane(`empty-${i}`, []),
          ),
          lane("last", ["c"]),
          lane("after", []),
        ]);
        const axis = direction === "right" ? "x" : "y";
        const path = facts.emptyCount
          ? `lanes.empty-${facts.emptyCount - 1}`
          : "lanes.last";
        const expected = [
          ["first", "a", "middle", "b", 0, "lanes.middle"],
          ["first", "a", "last", "c", 32 * facts.emptyCount, path],
          ["middle", "b", "last", "c", 32 * facts.emptyCount, path],
        ].map(([first, from, last, to, gap, path]) => ({
          id: `lane:${first}:${from}:${last}:${to}`,
          from,
          to,
          kind: "minimum",
          size: from,
          gap,
          metadata: {
            path,
            axis,
            role: "separation",
            origin: "structural",
            strength: "required",
            tier: "contractual",
          },
        }));
        expect(rows(input, axis, false)).toEqual(expected);
      }
    }),
    { numRuns: 30 },
  );
});
