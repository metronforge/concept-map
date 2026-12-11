import { expect, test, vi } from "vitest";
import {
  check,
  isSameRankRoutingError,
  layout,
} from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { measureLabel } from "../../../src/layout/measure.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { SourceMapSchema, ResolvedMapSchema } from "../../../src/schema.js";

function fixture() {
  return SourceMapSchema.parse({
    format: 3,
    id: "free-rank",
    title: "Free arrow and rank",
    direction: "down",
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A", layer: "work" },
      b: { label: "B", layer: "work" },
    },
    edges: { ab: { from: "a", to: "b" } },
    layout: {
      hints: [{ kind: "sameRank", nodes: ["a", "b"], strength: "required" }],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [
          {
            id: "x",
            title: "X",
            text: "",
            show: ["a", "b"],
            edges: ["ab"],
          },
        ],
      },
    ],
  });
}

test.each([dagreEngine, elkEngine])(
  "rank must not certify source exclusion from engine forward edge",
  async (engine) => {
    const source = fixture();
    const witness = ResolvedMapSchema.parse({
      ...source,
      viewBox: [220, 90],
      nodes: {
        a: { ...source.nodes.a, box: [16, 16, 60, 36] },
        b: { ...source.nodes.b, box: [140, 16, 60, 36] },
      },
      edges: {
        ab: { ...source.edges.ab, path: "M76 25 H140" },
      },
    });
    const report = check(source, witness);
    expect(report.hard).toBe(0);
    expect(report.routes).toEqual([]);
    expect(report.constraints.map(({ holds }) => holds)).toEqual([true]);
    const outcome = await layout(source, engine, { intent: false }).catch(
      (e: unknown) => e,
    );
    // An engine forward edge is not a source fact: the refusal is a routing
    // failure of the placed groups, never a same-rank contradiction.
    expect(isSameRankRoutingError(outcome), JSON.stringify(outcome)).toBe(true);
  },
);

test("a later width may prove a new original rank contradiction", async () => {
  const source = fixture();
  source.direction = "right";
  source.edges = {};
  source.scenarios[0]!.steps[0]!.edges = [];
  source.nodes.b!.label =
    "A substantially longer label to enlarge on width changes";
  const natural = buildProblem(source, measureLabel).nodes;
  source.layout!.hints.push(
    {
      kind: "pin",
      node: "a",
      at: [natural[0]!.width / 2, natural[0]!.height / 2],
      strength: "required",
    },
    {
      kind: "pin",
      node: "b",
      at: [natural[1]!.width / 2, natural[1]!.height / 2 + 120],
      strength: "required",
    },
  );
  const widths: number[][] = [];
  const engine: LayoutEngine = {
    async layout({ nodes }) {
      widths.push(nodes.map(({ width }) => width));
      return {
        nodes: Object.fromEntries(
          nodes.map(({ id, width, height }, i) => [
            id,
            [0, 120 * i, width, height] as const,
          ]),
        ),
        lanes: {},
        edges: {},
      };
    },
  };
  const wide = await layout(source, engine, { strict: true });
  expect(wide.nodes.a.box[0]).toBe(wide.nodes.b.box[0]);
  widths.length = 0;
  await expect(layout(source, engine, { widthEm: 8 })).rejects.toMatchObject({
    kind: "same-rank-contradiction",
    data: {
      conflicts: expect.arrayContaining([
        "layout.hints[0]",
        "layout.hints[1]",
        "layout.hints[2]",
      ]),
    },
  });
  expect(widths).toHaveLength(2);
  const [before, after] = widths;
  expect(after![0]! - before![0]!).not.toBe(after![1]! - before![1]!);
  // The contradiction is explained from the rows of the later width.
});

// ADR 0034: the explanation uses the measured problem of this layout call,
// whichever measurer produced it.
test("a source same-rank contradiction is reported with any measurer", async () => {
  const source = fixture();
  source.layout!.hints.push(
    { kind: "pin", node: "a", at: [30, 18], strength: "required" },
    { kind: "pin", node: "b", at: [30, 118], strength: "required" },
  );
  const measure: typeof measureLabel = (text, style) =>
    measureLabel(text, style);
  const unobserved: typeof measureLabel = (text, style) => {
    const size = measure(text, style);
    return {
      ...size,
      get width() {
        return size.width;
      },
    };
  };
  for (const measurer of [measure, unobserved])
    await expect(
      layout(source, dagreEngine, { measureLabel: measurer }),
    ).rejects.toMatchObject({
      kind: "same-rank-contradiction",
      data: {
        conflicts: expect.arrayContaining([
          "layout.hints[0]",
          "layout.hints[1]",
          "layout.hints[2]",
        ]),
      },
    });
});
