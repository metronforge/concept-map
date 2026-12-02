import assert from "node:assert/strict";
import { feasibleWitness } from "./feasible.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { ratio } from "../../dist/layout/relations/rational.js";
import { projectWitness } from "./project-witness.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";

const q = (...values) => values.map((v) => ratio(BigInt(v)));
// Removing lower/upper pairs, forgetting constant rows, losing the strongest
// duplicate or reconstructing in the wrong variable order breaks these cases.
const cases = [
  // Three directions with a coupled sum: each coordinate <=1 cannot sum to 4.
  [
    [
      [1, 0, -1],
      [2, 0, -1],
      [3, 0, -1],
      [0, 4, 4],
    ],
    q(0, 0, 0, 0),
    [q(1, 0, 0, 1), q(0, 1, 0, 1), q(0, 0, 1, 1)],
    null,
  ],
  // Tight positive, negative and fractional parameters, with a dependent value.
  [
    [
      [0, 1, 1],
      [1, 0, -1],
      [0, 2, -3],
      [2, 0, 3],
      [0, 3, 5],
      [3, 0, -5],
    ],
    q(0, 0, 0, 0),
    [q(2, 0, 0, 1), q(0, 1, 0, 0), q(0, 0, 1, 0)],
    [
      ["1", "1"],
      ["-3", "1"],
      ["5", "1"],
      ["1", "2"],
    ],
  ],
  // Strongest parallel row survives even if the weaker row appears last.
  [
    [
      [0, 1, 5],
      [0, 2, 6],
    ],
    q(0, 0),
    [q(1, 2)],
    [
      ["5", "1"],
      ["10", "1"],
    ],
  ],
  // Constant conditions must survive every elimination.
  [[[0, 2, 1]], q(0, 0), [q(1, 0)], null],
  // Both one-sided signs and entirely free parameters.
  [
    [
      [0, 2, 3],
      [3, 0, 2],
    ],
    q(7, 0, 0),
    [q(1, 0, 0), q(0, 1, 0), q(0, 0, 1)],
    [
      ["7", "1"],
      ["3", "1"],
      ["-2", "1"],
    ],
  ],
  [
    [],
    q(2, 3),
    [q(1, 0), q(0, 1)],
    [
      ["2", "1"],
      ["3", "1"],
    ],
  ],
  // Zero-dimensional systems still check constant feasibility.
  [[[0, 1, 2]], q(2), [], [["2", "1"]]],
  [[[0, 1, 3]], q(2), [], null],
  // Eliminate the second parameter first (no pairs), then restore its slot.
  [
    [
      [0, 1, 2],
      [1, 0, -2],
      [0, 2, 3],
    ],
    q(0, 0),
    [q(1, 0), q(0, 1)],
    [
      ["2", "1"],
      ["3", "1"],
    ],
  ],
];
for (const [edges, point, basis, expected] of cases) {
  const graph = {
    variables: point.map((_, i) => `x${i}`),
    edges: edges.map(([from, to, weight]) => ({ from, to, weight })),
  };
  for (const ordered of [
    graph,
    { ...graph, edges: [...graph.edges].reverse() },
  ]) {
    const proof = projectWitness(ordered, point, basis);
    assert.deepEqual(proof, expected);
    if (proof) assert(checkFeasibleWitness(ordered, [], proof));
  }
}
// Integration: point/line/plane search cannot repair three independent triples.
const triples = {
  variables: ["origin", "a", "b", "c", "d", "e", "f", "g", "h", "i"].map(
    (id) => ({ id, size: 0 }),
  ),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: ["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((to) => ({
    id: to,
    from: "origin",
    to,
    kind: "minimum",
    gap: ["a", "d", "g"].includes(to) ? 10 / 64 : 0,
  })),
};
const threeRows = [
  ["a", "b", "c"],
  ["d", "e", "f"],
  ["g", "h", "i"],
].map(([a, b, c]) => ({
  kind: "linear",
  terms: [
    { variable: a, coefficient: 1 },
    { variable: b, coefficient: -2 },
    { variable: c, coefficient: 1 },
  ],
  constant: 0,
}));
const graph = normalizeRelations(triples);
assert(
  checkFeasibleWitness(graph, threeRows, [
    ["0", "1"],
    ["10", "1"],
    ["5", "1"],
    ["0", "1"],
    ["10", "1"],
    ["5", "1"],
    ["0", "1"],
    ["10", "1"],
    ["5", "1"],
    ["0", "1"],
  ]),
);
assert(
  checkFeasibleWitness(
    graph,
    threeRows,
    feasibleWitness(triples, graph, threeRows),
  ),
);
console.log(
  "Nine exact projection cases and the three-triple integration regression pass",
);
