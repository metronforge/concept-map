import assert from "node:assert/strict";
import { variationWitness } from "./variation.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const q = (...values) => values.map((v) => [String(v), "1"]);
const edge = (from, to, gap = 0) => ({
  id: `${from}-${to}`,
  kind: "minimum",
  from,
  to,
  gap: gap / 64,
});
const system = (relations = []) => ({
  variables: ["a", "b", "c", "d"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "a", position: 0 }],
  relations,
});
const row = (terms, constant = 0) => ({
  kind: "linear",
  terms: terms.map(([variable, coefficient]) => ({ variable, coefficient })),
  constant,
});
const input = system();
const graph = normalizeRelations(input);
const first = q(0, 0, 0, 0);
const pair = [first, q(0, 1, 0, 0)];
// A valid system-wide shift does not prove motion of the requested coordinate.
assert(!checkVariationWitness(graph, [], pair, 0));
assert(!checkVariationWitness(graph, [], pair, 2));
assert(checkVariationWitness(graph, [], pair, 1));
for (const coordinate of [-1, 4, 0.5, null, "1"]) {
  assert(!checkVariationWitness(graph, [], pair, coordinate));
  assert.equal(variationWitness(input, graph, [], first, coordinate), null);
}
assert(!checkVariationWitness(graph, [], [first, q(1, 1, 0, 0)], 1));
assert(!checkVariationWitness(graph, [], [first], 1));
assert(!checkVariationWitness(graph, [], null, 1));
assert(!checkVariationWitness(graph, [], [first, q(0, 0, 0, 0)], 1));
assert(
  !checkVariationWitness(
    graph,
    [],
    [
      first,
      [
        ["0", "1"],
        ["1", "0"],
        ["0", "1"],
        ["0", "1"],
      ],
    ],
    1,
  ),
);
// Literal coordinate expectations catch an unrelated direction being returned.
const cases = [
  [input, [], first, [false, true, true, true]],
  [
    system([edge("b", "c"), edge("c", "b")]),
    [],
    first,
    [false, true, true, true],
  ],
  [
    system([edge("b", "c"), edge("c", "b"), edge("b", "a")]),
    [],
    first,
    [false, true, true, true],
  ],
  [
    system([edge("a", "b"), edge("a", "c")]),
    [
      row([
        ["b", 1],
        ["c", 2],
      ]),
    ],
    first,
    [false, false, false, true],
  ],
  [
    system([edge("a", "b"), edge("b", "a", -1)]),
    [
      row([
        ["b", 1],
        ["c", -1],
      ]),
    ],
    [
      ["0", "1"],
      ["3", "4"],
      ["3", "4"],
      ["0", "1"],
    ],
    [false, true, true, true],
  ],
  [
    input,
    [row([["b", 2]], 1)],
    [
      ["0", "1"],
      ["1", "2"],
      ["0", "1"],
      ["0", "1"],
    ],
    [false, false, true, true],
  ],
];
for (const [source, rows, point, expected] of cases) {
  for (const reversed of [false, true]) {
    const ordered = {
      ...source,
      relations: reversed ? [...source.relations].reverse() : source.relations,
    };
    const g = normalizeRelations(ordered);
    for (const [coordinate, moving] of expected.entries()) {
      const second = variationWitness(ordered, g, rows, point, coordinate);
      assert.equal(Boolean(second), moving, `coordinate ${coordinate}`);
      if (second) {
        assert(checkVariationWitness(g, rows, [point, second], coordinate));
        assert.notEqual(
          BigInt(point[coordinate][0]) * BigInt(second[coordinate][1]),
          BigInt(second[coordinate][0]) * BigInt(point[coordinate][1]),
        );
      }
    }
  }
}
assert.equal(variationWitness(input, graph, [], q(1, 0, 0, 0), 1), null);
console.log(
  "Coordinate motion cases, reversed inputs and tampering checks pass",
);
