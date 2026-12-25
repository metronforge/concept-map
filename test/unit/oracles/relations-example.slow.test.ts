import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { measureLabel } from "../../../src/layout/measure.js";
import { layout } from "../../../src/layout/index.js";
import { SourceMapSchema } from "../../../src/schema.js";
import {
  attachmentBox,
  sourceHolds,
  type GeometryHint,
} from "./source-geometry";

const source = SourceMapSchema.parse(
  JSON.parse(readFileSync("examples/relations/map.json", "utf8")),
);
// Freeze the original source expectations (half-ticks). A changed fixture
// must be re-reviewed, not compiled using the production predicate builder.
const required: GeometryHint[] = [
  {
    kind: "equalSpacing",
    nodes: ["guest", "cashier", "barista", "pickup"],
    axis: "y",
    minimum: 8192n,
  },
  {
    kind: "relation",
    node: "receipt",
    of: "cashier",
    side: "right",
    gap: 6144n,
    exact: false,
  },
];
const preferred: GeometryHint[] = [
  { kind: "align", nodes: ["cashier", "receipt"], same: "y", anchor: "centre" },
  {
    kind: "between",
    node: "menu",
    of: ["guest", "cashier"],
    at: [1n, 2n],
    axes: ["y"],
  },
  {
    kind: "relation",
    node: "menu",
    of: "cashier",
    side: "left",
    gap: 6144n,
    exact: false,
  },
];

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const) {
  // 24 em is narrow enough that both engines need the width pass: the
  // placement state draws this map more compactly than 30 em requires.
  test.each([undefined, 24])(
    "%s width: " + name + " independently measures public hint outcomes",
    async (widthEm) => {
      const drops: string[] = [];
      const guestFontSizes = new Set<number>();
      const resolved = await layout(source, engine, {
        strict: true,
        measureLabel: (text, style) => {
          if (text === "Guest") guestFontSizes.add(style.fontSize);
          return measureLabel(text, style);
        },
        ...(widthEm === undefined ? {} : { widthEm }),
        onUnsupportedHints: (hints) =>
          drops.push(...hints.map(({ path }) => path)),
      });
      const boxes = Object.fromEntries(
        Object.entries(resolved.nodes).map(([id, { box }]) => [
          id,
          attachmentBox(box),
        ]),
      );
      expect(
        required.map((hint) => sourceHolds(hint, boxes, "hand-drawing")),
      ).toEqual([true, true]);
      if (widthEm !== undefined) expect(guestFontSizes.size).toBeGreaterThan(1);
      if (widthEm === undefined) {
        expect(drops).toEqual([]);
        expect(
          preferred.map((hint) => sourceHolds(hint, boxes, "hand-drawing")),
        ).toEqual([true, true, true]);
      }
    },
  );
}
