import assert from "node:assert/strict";
import { feasibleWitness } from "./feasible.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const system = {
  variables: ["origin", "a", "b"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: [
    { id: "floor", from: "origin", to: "a", kind: "minimum", gap: 10 / 64 },
    { id: "same", from: "a", to: "b", kind: "equal", gap: 0 },
  ],
};
const graph = normalizeRelations(system);
const fixed = (constant) => ({
  kind: "linear",
  terms: [{ variable: "a", coefficient: 2 }],
  constant,
});
const rows = [fixed(21)];
// Literal tick values: origin=0, a=b=10.5 meet floor=10 and 2a=21.
const proof = [
  ["0", "1"],
  ["21", "2"],
  ["21", "2"],
];
assert(checkFeasibleWitness(graph, rows, proof));
assert.deepEqual(feasibleWitness(system, graph, rows), proof);
// Projection finds a point satisfying the floor.
assert(checkFeasibleWitness(graph, [], feasibleWitness(system, graph, [])));
assert.equal(feasibleWitness(system, graph, [fixed(19)]), null);
assert.equal(feasibleWitness(system, graph, [fixed(21), fixed(22)]), null);
assert(!checkFeasibleWitness(graph, rows, null));
assert(!checkFeasibleWitness(graph, rows, proof.slice(1)));
assert(!checkFeasibleWitness(graph, [fixed(22)], proof));
// Reject violated minimum, equality, and anchor bounds independently.
assert(
  !checkFeasibleWitness(
    graph,
    [],
    [
      ["0", "1"],
      ["9", "1"],
      ["9", "1"],
    ],
  ),
);
assert(
  !checkFeasibleWitness(graph, rows, [
    ["0", "1"],
    ["21", "2"],
    ["11", "1"],
  ]),
);
assert(
  !checkFeasibleWitness(graph, rows, [
    ["1", "1"],
    ["21", "2"],
    ["21", "2"],
  ]),
);
for (const bad of [
  ["1", "0"],
  ["1", "-2"],
  ["oops", "1"],
  [21, 2],
]) {
  const changed = structuredClone(proof);
  changed[1] = bad;
  assert(!checkFeasibleWitness(graph, rows, changed));
}
const unknown = [
  { ...fixed(21), terms: [{ variable: "missing", coefficient: 1 }] },
];
assert(!checkFeasibleWitness(graph, unknown, proof));
// Repeated terms add, rather than overwriting an earlier coefficient.
assert(
  checkFeasibleWitness(
    graph,
    [
      {
        kind: "linear",
        terms: [
          { variable: "a", coefficient: 1 },
          { variable: "a", coefficient: 1 },
        ],
        constant: 21,
      },
    ],
    proof,
  ),
);
console.log(
  "Mixed feasible witnesses pass, including rational and tampering cases",
);
