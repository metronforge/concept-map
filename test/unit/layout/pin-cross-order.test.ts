import { expect, test } from "vitest";
import { check, layout } from "../../../src/layout/index.js";
import { parseMap } from "../../../src/layout/check.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";

// #298: the engine's cross order is a branch assumption. A required pin that
// leaves no room for the box the engine put before it must reorder the boxes,
// not end in an internal contradiction.
const map = (labels: Record<string, string>, pins: [string, number][]) => {
  const ids = Object.keys(labels);
  return {
    format: 3,
    id: "pins",
    title: "Pins",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: Object.fromEntries(
      ids.map((id) => [id, { label: labels[id], layer: "main" }]),
    ),
    edges: {},
    layout: {
      hints: pins.map(([node, x]) => ({
        kind: "pin",
        node,
        at: [x, 40],
        strength: "required",
      })),
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ids }],
      },
    ],
  };
};

const cases: [string, Record<string, string>, [string, number][]][] = [
  ...[40, 60, 100].map(
    (x): [string, Record<string, string>, [string, number][]] => [
      `the second of two boxes pinned at x = ${x}`,
      { a: "Alpha", d: "D" },
      [["d", x]],
    ],
  ),
  [
    "a free box with no room between two pins",
    { a: "Alpha", b: "A much wider middle node", c: "Gamma" },
    [
      ["a", 40],
      ["c", 160],
    ],
  ],
];

for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const [title, labels, pins] of cases)
    test(`${name}: ${title} is placed with its pins`, async () => {
      const source = map(labels, pins);
      const drawing = await layout(source, engine, { strict: true });
      for (const [node, x] of pins) {
        const [left, , width] = drawing.nodes[node].box;
        expect(left + width / 2).toBe(x);
      }
      const report = check(parseMap(source), drawing);
      expect(report.hard).toBe(0);
      expect(report.constraints.every((c) => c.holds)).toBe(true);
    });
