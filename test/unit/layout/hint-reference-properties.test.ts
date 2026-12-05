import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema } from "../../../src/schema";
import { validateReferences } from "../../../src/schema/references";
import { sourceFixture } from "./fixture";

const inputs = fc.record({
  nodes: fc.uniqueArray(fc.stringMatching(/^node_[a-z]{1,8}$/), {
    minLength: 3,
    maxLength: 6,
  }),
  missing: fc.stringMatching(/^missing_[a-z]{1,8}$/),
  offset: fc.integer({ min: 0, max: 4 }),
});

type Position = { path: string; field: string; index?: number };
type HintCase = {
  kind: string;
  hint: (nodes: string[]) => Record<string, unknown>;
  positions: (nodes: string[]) => Position[];
};
const listPositions = (nodes: string[]): Position[] =>
  nodes.map((_, index) => ({ path: `nodes[${index}]`, field: "nodes", index }));
// MC/DC for relation dispatch: each of relation/align/between/equalSpacing
// gives one true condition against pin's all-false vector. For list selection,
// align (1, 0) and equalSpacing (0, 1) each pair with relation (0, 0).
const cases: HintCase[] = [
  {
    kind: "sameRank",
    hint: (nodes) => ({ kind: "sameRank", nodes }),
    positions: listPositions,
  },
  {
    kind: "align",
    hint: (nodes) => ({ kind: "align", nodes, same: "x" }),
    positions: listPositions,
  },
  {
    kind: "equalSpacing",
    hint: (nodes) => ({ kind: "equalSpacing", nodes, axis: "y" }),
    positions: listPositions,
  },
  {
    kind: "relation",
    hint: ([node, of]) => ({ kind: "relation", node, of, side: "right" }),
    positions: () => [
      { path: "node", field: "node" },
      { path: "of", field: "of" },
    ],
  },
  {
    kind: "between",
    hint: ([node, first, second]) => ({
      kind: "between",
      node,
      of: [first, second],
    }),
    positions: () => [
      { path: "node", field: "node" },
      { path: "of[0]", field: "of", index: 0 },
      { path: "of[1]", field: "of", index: 1 },
    ],
  },
  {
    kind: "pin",
    hint: ([node]) => ({ kind: "pin", node, at: [0, 0] }),
    positions: () => [{ path: "node", field: "node" }],
  },
  {
    kind: "side",
    hint: () => ({ kind: "side", edge: "ab", end: "from", side: "top" }),
    positions: () => [{ path: "edge", field: "edge" }],
  },
  {
    kind: "free",
    hint: () => ({ kind: "free", edge: "ab" }),
    positions: () => [{ path: "edge", field: "edge" }],
  },
];

test.each(cases)(
  "$kind reports every dangling reference at its exact path",
  ({ hint, positions }) => {
    fc.assert(
      fc.property(inputs, ({ nodes, missing, offset }) => {
        const base = sourceFixture();
        for (const node of nodes) base.nodes[node] = { ...base.nodes.a };
        const target = hint(nodes);
        // A valid prefix varies the target index without duplicate-pin/side effects.
        const prefix = Array.from({ length: offset }, () => ({
          kind: "free",
          edge: "ab",
        }));
        const parse = (value: Record<string, unknown>) =>
          SourceMapSchema.parse({
            ...base,
            layout: { hints: [...prefix, value] },
          });
        expect(() => validateReferences(parse(target))).not.toThrow();
        for (const { path, field, index } of positions(nodes)) {
          const broken = structuredClone(target);
          if (index === undefined) broken[field] = missing;
          else (broken[field] as string[])[index] = missing;
          const kind = field === "edge" ? "edge" : "node";
          expect(() => validateReferences(parse(broken))).toThrowError(
            new Error(
              `layout.hints[${offset}].${path}: unknown ${kind} “${missing}”`,
            ),
          );
        }
      }),
    );
  },
);
