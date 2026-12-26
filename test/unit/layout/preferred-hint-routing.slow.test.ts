import fc from "fast-check";
import { expect, test } from "vitest";
import { check, layout, layoutNarrow } from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { isStatedRelationsError } from "../../../src/layout/stated-errors.js";
import { SourceMapSchema } from "../../../src/schema.js";
import type { SourceMap } from "../../../src/schema.js";
import type {
  LayoutEngine,
  UnsupportedHint,
} from "../../../src/layout/types.js";

const graph = fc.record({
  boxes: fc.array(fc.nat(99), { minLength: 4, maxLength: 10 }),
  right: fc.boolean(),
  lanes: fc.boolean(),
  orthogonal: fc.boolean(),
  repeat: fc.boolean(),
  free: fc.boolean(),
  pin: fc.boolean(),
});

type Graph = ReturnType<typeof graph.generate>["value"];

function nodes(boxes: number[], lanes: boolean) {
  return Object.fromEntries(
    boxes.map((size, i) => [
      `n${i}`,
      {
        label: ["Pay", "Store", "Pack"][size % 3],
        layer: "work",
        kind: ["circle", "diamond", "box"][size % 3],
        ...(lanes && { lane: `lane${i % 2}` }),
      },
    ]),
  );
}

function edges(boxes: number[], repeat: boolean) {
  const tree = boxes
    .slice(1)
    .map((parent, i) => [
      `e${i}`,
      { from: `n${parent % (i + 1)}`, to: `n${i + 1}`, label: "next" },
    ]);
  return {
    ...Object.fromEntries(tree),
    back: { from: `n${boxes.length - 1}`, to: "n0" },
    ...(repeat && { loop: { from: "n2", to: "n2" } }),
  };
}

function hints(sample: Graph, required: boolean) {
  const last = `n${sample.boxes.length - 1}`;
  const relation = {
    kind: "relation",
    node: last,
    of: "n1",
    side: sample.right ? "right" : "below",
    strength: required ? "required" : "preferred",
  };
  return [
    relation,
    ...(sample.repeat ? [{ ...relation, node: "n1", of: last }] : []),
    ...(sample.free
      ? [{ kind: "free", edge: sample.repeat ? "loop" : "back" }]
      : []),
    ...(sample.pin ? [{ kind: "pin", node: "n0", at: [150, 150] }] : []),
  ];
}

function map(sample: Graph, required = false): SourceMap {
  const lane = { label: "Lane", layer: "work" };
  const shape = (name: string) => ({ label: name, shape: name });
  return SourceMapSchema.parse({
    format: 3,
    id: "sample",
    title: "Sample",
    direction: sample.right ? "right" : "down",
    layers: { work: { label: "Work" } },
    lanes: sample.lanes ? { lane0: lane, lane1: lane } : {},
    kinds: {
      box: shape("box"),
      circle: shape("circle"),
      diamond: shape("diamond"),
    },
    nodes: nodes(sample.boxes, sample.lanes),
    edges: edges(sample.boxes, sample.repeat),
    layout: {
      hints: hints(sample, required),
      ...(sample.orthogonal && { routing: "right-angled" }),
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "a", title: "A", text: "" }],
      },
    ],
  });
}

async function checkPreferences(input: SourceMap, engine: LayoutEngine) {
  const reports: UnsupportedHint[] = [];
  const drawing = await layout(input, engine, {
    widthEm: 39,
    onUnsupportedHints: (items) => reports.push(...items),
  });
  for (const verdict of check(input, drawing).constraints)
    if (verdict.strength === "preferred" && verdict.holds === false)
      expect(reports.map(({ path }) => path)).toContain(verdict.path);
  await layoutNarrow(input, engine, 39);
}

async function checkRequired(draw: () => Promise<unknown>) {
  try {
    await draw();
  } catch (error) {
    if (!isStatedRelationsError(error)) throw error;
    expect(error.data.paths.length).toBeGreaterThan(0);
    return 1;
  }
  return 0;
}

for (const [name, engine] of [
  ["Dagre", dagreEngine],
  ["ELK", elkEngine],
] as const) {
  test.each(Array.from({ length: 8 }, (_, i) => 597001 + i))(
    `${name}: preferred layouts report misses (seed %i)`,
    async (seed) => {
      await fc.assert(
        fc.asyncProperty(graph, (sample) =>
          checkPreferences(map(sample), engine),
        ),
        { seed, numRuns: 20 },
      );
    },
  );

  test(`${name}: required failures name their source hints`, async () => {
    let rejected = 0;
    await fc.assert(
      fc.asyncProperty(graph, async (sample) => {
        const input = map(sample, true);
        rejected += await checkRequired(() => layout(input, engine));
        rejected += await checkRequired(() => layoutNarrow(input, engine, 39));
      }),
      { seed: 597009, numRuns: 24 },
    );
    expect(rejected).toBeGreaterThan(0);
  });
}
