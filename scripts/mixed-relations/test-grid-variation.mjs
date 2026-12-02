import assert from "node:assert/strict";
import { gridWitness } from "./grid.mjs";

const point = (...values) => values.map((n) => [String(n), "1"]);
const graph = { variables: ["a", "b"], edges: [] };
const equal = (a, b, constant = 0) => ({
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});
const first = point(0, 0);
const second = gridWitness(graph, [equal(1, -1)], first, first);
assert.notDeepEqual(second, first, "search must exclude the known point");
const { checkGridVariationWitness } = await import("./grid-variation.mjs");
assert(checkGridVariationWitness(graph, [equal(1, -1)], [first, second]));

// A fractional seed needs a coupled integer move; a alone cannot be rounded.
const coupled = gridWitness(
  graph,
  [equal(1, -2)],
  [
    ["1", "1"],
    ["1", "2"],
  ],
  first,
);
assert(checkGridVariationWitness(graph, [equal(1, -2)], [first, coupled]));

// Rational motion can exist even when the bounded region has one grid point:
// 0 <= a <= 1, a = 2b. A local miss must remain null, never a uniqueness proof.
const bounded = {
  ...graph,
  edges: [
    { from: 0, to: 1, weight: 0 },
    { from: 1, to: 0, weight: -1 },
  ],
};
assert.equal(gridWitness(bounded, [equal(1, -2)], first, first), null);
// Solutions (10, 1) and (-10, -1) are outside this finite neighborhood.
assert.equal(gridWitness(graph, [equal(1, -10)], first, first), null);
// Exclusion compares values rather than fraction encodings.
const fixed = [equal(1, 0), equal(0, 1)];
assert.equal(
  gridWitness(graph, fixed, first, [
    ["0", "2"],
    ["0", "3"],
  ]),
  null,
);
assert.equal(gridWitness(graph, fixed, first, null), null);
assert.equal(
  gridWitness(graph, fixed, first, [
    ["0", "0"],
    ["0", "1"],
  ]),
  null,
);

assert(!checkGridVariationWitness(graph, [], [first, first]));
assert(
  !checkGridVariationWitness(
    graph,
    [],
    [
      first,
      [
        ["0", "2"],
        ["0", "3"],
      ],
    ],
  ),
);
assert(
  !checkGridVariationWitness(
    graph,
    [],
    [
      first,
      [
        ["1", "2"],
        ["0", "1"],
      ],
    ],
  ),
);
assert(!checkGridVariationWitness(graph, [equal(1, -1)], [first, point(1, 0)]));
assert(!checkGridVariationWitness(bounded, [], [first, point(2, 0)]));
assert(
  !checkGridVariationWitness(
    graph,
    [],
    [
      first,
      [
        ["1", "0"],
        ["0", "1"],
      ],
    ],
  ),
);
assert(!checkGridVariationWitness(graph, [], null));
assert(!checkGridVariationWitness(graph, [], [first]));
assert(
  checkGridVariationWitness(
    graph,
    [],
    [
      first,
      [
        ["2", "2"],
        ["0", "1"],
      ],
    ],
  ),
);
console.log(
  "Seven distinct grid search cases and independent pair tampering pass",
);
