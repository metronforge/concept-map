import assert from "node:assert/strict";
import { variationWitness } from "./variation.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const system = (relations = [], anchors = []) => ({
  variables: ["a", "b", "c"].map((id) => ({ id, size: 0 })),
  anchors: anchors.length
    ? anchors
    : [{ id: "pin", variable: "a", position: 0 }],
  relations,
});
const edge = (from, to, gap, kind = "minimum") => ({
  id: `${from}-${to}`,
  from,
  to,
  gap: gap / 64,
  kind,
});
const pin = (variable, ticks) => ({
  id: variable,
  variable,
  position: ticks / 64,
});
const midpoint = [
  {
    kind: "linear",
    terms: [
      { variable: "a", coefficient: 1 },
      { variable: "b", coefficient: -2 },
      { variable: "c", coefficient: 1 },
    ],
    constant: 0,
  },
];
const q = (...values) => values.map((v) => [String(v), "1"]);
// A one-sided or fractional interval must allow motion, tight bounds must not.
const cases = [
  [system(), [], q(0, 0, 0), true],
  [system([edge("a", "b", 0)], [pin("a", 0)]), midpoint, q(0, 0, 0), true],
  [
    system([edge("a", "b", 0), edge("b", "c", 0)], [pin("a", 0), pin("c", 1)]),
    midpoint,
    [
      ["0", "1"],
      ["1", "2"],
      ["1", "1"],
    ],
    false,
  ],
  [system([], [pin("a", 0), pin("b", 0), pin("c", 0)]), [], q(0, 0, 0), false],
  [system([edge("a", "b", 0, "equal")]), [], q(0, 0, 0), true],
  [system([edge("a", "b", 1)]), midpoint, q(0, 0, 0), false],
  [system([edge("b", "a", 0)], [pin("a", 0)]), midpoint, q(0, 0, 0), true],
  [
    system([edge("a", "b", 0), edge("b", "c", 0)], [pin("a", 0), pin("c", 1)]),
    [],
    [
      ["0", "1"],
      ["1", "2"],
      ["1", "1"],
    ],
    true,
  ],
  // Opposite inequalities fix all coordinates without explicit equal rows.
  [
    system(
      [
        edge("a", "b", 0),
        edge("b", "a", 0),
        edge("b", "c", 0),
        edge("c", "b", 0),
      ],
      [pin("a", 0)],
    ),
    [],
    q(0, 0, 0),
    false,
  ],
];
for (const [input, rows, point, expected] of cases) {
  for (const ordered of [
    input,
    { ...input, relations: [...input.relations].reverse() },
  ]) {
    const graph = normalizeRelations(ordered);
    const second = variationWitness(ordered, graph, rows, point);
    assert.equal(second !== null, expected);
    if (second) assert(checkVariationWitness(graph, rows, [point, second]));
  }
}
const graph = normalizeRelations(system([], [pin("a", 0)]));
const pair = [q(0, 0, 0), q(0, 1, 2)];
assert(checkVariationWitness(graph, midpoint, pair));
assert(!checkVariationWitness(graph, midpoint, [pair[0], pair[0]]));
assert(
  !checkVariationWitness(graph, midpoint, [
    q(0, 0, 0),
    [
      ["0", "2"],
      ["0", "3"],
      ["0", "4"],
    ],
  ]),
);
assert(!checkVariationWitness(graph, midpoint, [pair[0], q(0, 1, 3)]));
assert(!checkVariationWitness(graph, midpoint, [pair[0], q(1, 2, 3)]));
assert(
  !checkVariationWitness(graph, midpoint, [
    pair[0],
    [
      ["0", "1"],
      ["1", "0"],
      ["2", "1"],
    ],
  ]),
);
assert(!checkVariationWitness(graph, midpoint, [pair[0]]));
assert(!checkVariationWitness(graph, midpoint, null));
// Opposite bounds require a coupled move; individual basis lines are blocked.
const coupled = system([edge("b", "c", 0), edge("c", "b", 0)]);
const coupledGraph = normalizeRelations(coupled);
const coupledSecond = variationWitness(coupled, coupledGraph, [], q(0, 0, 0));
assert(coupledSecond);
assert(checkVariationWitness(coupledGraph, [], [q(0, 0, 0), coupledSecond]));
assert(checkVariationWitness(coupledGraph, [], [q(0, 0, 0), q(0, 1, 1)]));
const lowerGraph = normalizeRelations(system([edge("a", "b", 0)]));
assert(
  !checkVariationWitness(lowerGraph, midpoint, [q(0, 0, 0), q(0, -1, -2)]),
);
assert(!checkVariationWitness(graph, midpoint, [q(0, 0, 0), q(0, 1)]));

// Coupled negative motion is the only option when an upper bound is tight.
// A positive cone direction must also respect slack bounds via a fractional cap.
for (const [bounds, first] of [
  [[edge("b", "a", 0)], q(0, 0, 0)],
  [
    [edge("b", "a", -1), edge("a", "b", 0)],
    [
      ["0", "1"],
      ["3", "4"],
      ["3", "4"],
    ],
  ],
]) {
  const input = system([...coupled.relations, ...bounds]);
  for (const ordered of [
    input,
    { ...input, relations: [...input.relations].reverse() },
  ]) {
    const graph = normalizeRelations(ordered);
    const second = variationWitness(ordered, graph, [], first);
    assert(second);
    assert(checkVariationWitness(graph, [], [first, second]));
  }
}
// Three tight coordinates require simultaneous motion in three basis directions.
const triple = {
  ...coupled,
  variables: [...coupled.variables, { id: "d", size: 0 }],
  relations: [...coupled.relations, edge("c", "d", 0), edge("d", "c", 0)],
};
const tripleGraph = normalizeRelations(triple);
const tripleFirst = q(0, 0, 0, 0);
const tripleSecond = variationWitness(triple, tripleGraph, [], tripleFirst);
assert(tripleSecond);
assert(checkVariationWitness(tripleGraph, [], [tripleFirst, tripleSecond]));
console.log(
  "Variation cases, coupled shifts, reversed inputs and tampering checks pass",
);
