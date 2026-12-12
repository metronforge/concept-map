import { expect, it } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { ResolvedMapSchema, type ResolvedMap } from "../../../../src/schema.js";
import { derive } from "../../../../src/model/frame.js";
import {
  nodeStepAnchors,
  TEXT,
} from "../../../../src/layout/node-attachments.js";
import {
  together,
  visibility,
} from "../../../../src/layout/stages/visibility.js";

const books = (
  JSON.parse(readFileSync("test/fixtures/book-maps.json", "utf8")) as {
    map: unknown;
  }[]
).map(({ map }) => ResolvedMapSchema.parse(map));

/** Where the player paints the numbers an id names in one state. */
function positions(map: ResolvedMap, id: string, key: string): string[] {
  const [kind, a, b, c] = id.split(":");
  if (kind === "step") return [String(map.edges[a!]!.badge)];
  const scenario = map.scenarios[Number(a)]!;
  if (kind === "repeat") {
    if (c !== undefined) return []; // the per-badge alias of a report id
    const step = scenario.steps.find((t) => t.id === b)!;
    const all = key.endsWith(":all");
    return (scenario.repeatBadges ?? [])
      .filter((r) => r.step === b && step.edges.includes(r.edge))
      .filter(() => all || key === `${a}:${b}`)
      .map((r) => String(r.at));
  }
  // The checker's own row rule; the player has a separate copy.
  const anchor = nodeStepAnchors(
    map,
    TEXT,
    Object.fromEntries(Object.entries(map.nodes).map(([k, n]) => [k, n.box])),
  ).find((a) => a.id === id)!;
  return [String(anchor.at)];
}

/** Every state's painted numbers: from the player, and from the model. */
function compare(map: ResolvedMap) {
  const states = visibility(map);
  map.scenarios.forEach((s, i) => {
    const modes = [
      ...s.steps.map((_, step) => ({
        scenario: i,
        step,
        mode: "step" as const,
      })),
      { scenario: i, step: 0, mode: "all" as const },
    ];
    for (const state of modes) {
      const key = `${i}:${state.mode === "all" ? "all" : s.steps[state.step]!.id}`;
      const player = derive(map, state).badges.map((b) => String([b.x, b.y]));
      const model = [...states]
        .filter(([, keys]) => keys.has(key))
        .flatMap(([id]) => positions(map, id, key));
      expect(model.sort(), `${map.id} ${key}`).toEqual(player.sort());
    }
  });
}

it("paints the same numbers as the player in every state of the book maps", () => {
  for (const map of books) compare(map);
});

it("paints the same numbers as the player whatever the display options", () => {
  fc.assert(
    fc.property(
      fc.nat({ max: books.length - 1 }),
      fc.array(
        fc.record({
          edgeBadges: fc.boolean(),
          nodeBadges: fc.boolean(),
          edges: fc.constantFrom("all", "progressive"),
        }),
        { minLength: 8, maxLength: 8 },
      ),
      (k, displays) => {
        const map = structuredClone(books[k]!);
        map.scenarios.forEach((s, i) => {
          const d = displays[i % displays.length]!;
          Object.assign(s.display, d);
        });
        compare(ResolvedMapSchema.parse(map));
      },
    ),
    { numRuns: 60 },
  );
});

it("names a state that paints both numbers, or none", () => {
  const map = books.find((m) => m.scenarios.length > 1)!;
  const states = visibility(map);
  for (const [a, left] of states)
    for (const [b, right] of states) {
      const when = together(map, states, a, b);
      const shared = [...left].some((key) => right.has(key));
      expect(when !== undefined, `${a} ${b}`).toBe(shared);
    }
});
