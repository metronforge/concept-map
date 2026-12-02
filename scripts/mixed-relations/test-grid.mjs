import assert from "node:assert/strict";
import { gridWitness, checkGridWitness } from "./grid.mjs";

const graph = { variables: ["a", "b"], edges: [] };
const row = (a, b, constant) => ({
  terms: [
    { variable: "a", coefficient: a },
    { variable: "b", coefficient: b },
  ],
  constant,
});
const cases = [
  // Independent rounding fails; an already integral coordinate must move too.
  [
    graph,
    [row(1, -2, 0)],
    [
      ["1", "1"],
      ["1", "2"],
    ],
    true,
  ],
  [
    graph,
    [row(1, -2, 0)],
    [
      ["-1", "1"],
      ["-1", "2"],
    ],
    true,
  ],
  // Rational feasibility does not imply integer feasibility.
  [
    graph,
    [row(0, 2, 1)],
    [
      ["0", "1"],
      ["1", "2"],
    ],
    false,
  ],
  [
    { ...graph, edges: [{ from: 0, to: 1, weight: 1 }] },
    [row(1, -2, 0)],
    [
      ["1", "1"],
      ["1", "2"],
    ],
    true,
  ],
  // This bounded search must not wander to a distant integral solution.
  [
    graph,
    [row(1, -10, 0)],
    [
      ["5", "1"],
      ["1", "2"],
    ],
    false,
  ],
];
for (const [input, rows, point, expected] of cases) {
  const proof = gridWitness(input, rows, point);
  assert.equal(proof !== null, expected);
  if (proof) assert(checkGridWitness(input, rows, proof));
}
assert(
  !checkGridWitness(
    graph,
    [],
    [
      ["0", "1"],
      ["1", "2"],
    ],
  ),
);
assert(
  !checkGridWitness(
    graph,
    [row(1, -2, 0)],
    [
      ["1", "1"],
      ["0", "1"],
    ],
  ),
);
assert(
  !checkGridWitness(
    graph,
    [],
    [
      ["0", "0"],
      ["1", "1"],
    ],
  ),
);
assert(!checkGridWitness(graph, [], null));
assert(
  checkGridWitness(
    graph,
    [],
    [
      ["0", "1"],
      ["2", "2"],
    ],
  ),
);
console.log("Five nearby grid cases and independent checker tampering pass");
