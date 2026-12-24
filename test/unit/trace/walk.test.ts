import fc from "fast-check";
import { expect, it } from "vitest";
import { SourceMapSchema } from "../../../src/schema.js";
import { validateReferences } from "../../../src/layout/index.js";
import { recorder } from "../../../src/trace/index.js";

const walk = fc.array(
  fc.record({
    choice: fc.nat(),
    back: fc.boolean(),
    skip: fc.boolean(),
    value: fc.oneof(
      fc.integer(),
      fc.boolean(),
      fc.string(),
      fc.array(fc.integer(), { maxLength: 12 }),
    ),
  }),
  { minLength: 2, maxLength: 25 },
);

// A ring ensures there is always an outgoing edge. Extra edges can include loops.
const graphs = fc.integer({ min: 2, max: 8 }).chain((size) =>
  fc
    .array(fc.boolean(), { minLength: size * size, maxLength: size * size })
    .map((mask) => {
      const ids = Array.from({ length: size }, (_, i) => `n${i}`);
      const nodes = Object.fromEntries(
        ids.map((id) => [id, { label: id, layer: "base" }]),
      );
      const edges: Record<string, { from: string; to: string }> = {};
      ids.forEach((from, i) =>
        ids.forEach((to, j) => {
          if ((i + 1) % size === j || mask[i * size + j])
            edges[`e${i}_${j}`] = { from, to };
        }),
      );
      return { nodes, edges };
    }),
);

type Sample<T> = T extends fc.Arbitrary<infer A> ? A : never;

function follow(
  map: Sample<typeof graphs>,
  turns: Sample<typeof walk>,
  skipping: boolean,
) {
  const rec = recorder(map);
  let node = "n0";
  rec.hop(node, { count: 0 });
  const state: Record<string, unknown> = { count: 0 };
  const kept = [{ ...state }];
  for (const [i, turn] of turns.entries()) {
    const options = Object.entries(map.edges).filter(
      ([, e]) => e.from === node,
    );
    const [edge, { to }] = options[turn.choice % options.length];
    const omit = skipping && turn.back && turn.skip;
    rec.step(`Turn ${i}`);
    const update = { [`x${i % 3}`]: turn.value };
    rec.hop(to, update, [], { edge });
    Object.assign(state, update);
    if (!omit) kept.push({ ...state });
    if (turn.back) {
      rec.hop(node, { count: i + 1 }, [], { edge, reverse: true });
      state.count = i + 1;
      if (omit) rec.skip();
      else kept.push({ ...state });
    } else node = to;
  }
  const scenario = rec.scenario({ id: "walk", label: "Walk" });
  return { scenario, kept, state };
}

function checkWalk(
  map: Sample<typeof graphs>,
  { scenario, kept, state }: ReturnType<typeof follow>,
) {
  const source = SourceMapSchema.parse({
    ...map,
    id: "map",
    format: 3,
    title: "Map",
    layers: { base: { label: "Base" } },
    scenarios: [scenario],
  });
  validateReferences(source);
  const actual: Record<string, unknown>[] = [];
  const folded = {};
  for (const hop of scenario.flow) {
    Object.assign(folded, hop.set);
    const step = scenario.steps.find((s) => s.id === hop.step)!;
    if (!step.title.startsWith("Skipped")) actual.push({ ...folded });
  }
  expect(actual).toEqual(kept);
  expect(folded).toEqual(state);
}

it("replays the observed state at each kept hop of random walks", () => {
  fc.assert(
    fc.property(graphs, walk, (map, turns) => {
      checkWalk(map, follow(map, turns, false));
      checkWalk(map, follow(map, turns, true));
    }),
  );
});
