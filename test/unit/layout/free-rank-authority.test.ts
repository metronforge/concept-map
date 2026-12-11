import { expect, test } from "vitest";
import {
  check,
  isSameRankRoutingError,
  layout,
} from "../../../src/layout/index.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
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
    edges: { ab: { from: "a", to: "b" }, ba: { from: "b", to: "a" } },
    layout: {
      hints: [
        { kind: "free", edge: "ba", strength: "required" },
        { kind: "sameRank", nodes: ["a", "b"], strength: "required" },
      ],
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
            edges: ["ab", "ba"],
          },
        ],
      },
    ],
  });
}

test.each([dagreEngine, elkEngine])(
  "free+rank must not certify source exclusion from engine forward edge",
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
        ba: { ...source.edges.ba, path: "M140 43 H76" },
      },
    });
    const report = check(source, witness);
    expect(report.routes).toEqual([]);
    expect(report.constraints.map(({ holds }) => holds)).toEqual([null, true]);
    const outcome = await layout(source, engine, { intent: false }).catch(
      (e: unknown) => e,
    );
    // An engine forward edge is not a source fact: the refusal is a routing
    // failure of the placed groups, never a same-rank contradiction.
    expect(isSameRankRoutingError(outcome), JSON.stringify(outcome)).toBe(true);
  },
);
