import assert from "node:assert/strict";
import { ratio } from "../../dist/layout/relations/rational.js";
import { planeWitness } from "./plane-witness.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";

const q = (...values) => values.map((v) => ratio(BigInt(v)));
const cases = [
  // x=2t, y=2u: fractional parameters and a negative endpoint.
  [
    [
      [0, 1, 1],
      [1, 0, -1],
      [0, 2, -3],
      [2, 0, 3],
    ],
    q(0, 0),
    q(2, 0),
    q(0, 2),
    [
      ["1", "1"],
      ["-3", "1"],
    ],
  ],
  // x=t, y=u, z=t+u. Projecting z>=3 and y<=2 forces x>=1.
  [
    [
      [0, 3, 3],
      [1, 0, -1],
      [2, 0, -2],
    ],
    q(0, 0, 0),
    q(1, 0, 1),
    q(0, 1, 1),
    [
      ["1", "1"],
      ["2", "1"],
      ["3", "1"],
    ],
  ],
  // Both lower bounds on u must be compared with its upper bound.
  [
    [
      [0, 2, 2],
      [1, 2, 3],
      [2, 0, -4],
    ],
    q(0, 0),
    q(1, 0),
    q(0, 1),
    [
      ["0", "1"],
      ["3", "1"],
    ],
  ],
  // Projected contradiction: x+y>=4 with x<=1, y<=2.
  [
    [
      [0, 3, 4],
      [1, 0, -1],
      [2, 0, -2],
    ],
    q(0, 0, 0),
    q(1, 0, 1),
    q(0, 1, 1),
    null,
  ],
  // Inconsistent bounds independent of u must survive projection.
  [
    [
      [0, 1, 2],
      [1, 0, -1],
    ],
    q(0, 0),
    q(1, 0),
    q(0, 1),
    null,
  ],
  // A bound constant on the plane rejects only the plane.
  [[[0, 1, 1]], q(0, 0), q(0, 1), q(0, 2), null],
  // One-sided bounds on u impose no restriction on t.
  [
    [[0, 2, 2]],
    q(0, 0),
    q(1, 0),
    q(0, 1),
    [
      ["0", "1"],
      ["2", "1"],
    ],
  ],
  [
    [[2, 0, 2]],
    q(0, 0),
    q(1, 0),
    q(0, 1),
    [
      ["0", "1"],
      ["-2", "1"],
    ],
  ],
  // Fractional coordinate: x=2t, z=t; x>=1 implies z=1/2.
  [
    [
      [0, 1, 1],
      [0, 2, 1],
    ],
    q(0, 0, 0),
    q(2, 0, 1),
    q(0, 1, 0),
    [
      ["1", "1"],
      ["1", "1"],
      ["1", "2"],
    ],
  ],
  [
    [],
    q(2, 3),
    q(1, 0),
    q(0, 1),
    [
      ["2", "1"],
      ["3", "1"],
    ],
  ],
];
for (const [edges, point, first, second, expected] of cases) {
  const graph = {
    variables: point.map((_, i) => `x${i}`),
    edges: edges.map(([from, to, weight]) => ({ from, to, weight })),
  };
  const proof = planeWitness(graph, point, first, second);
  assert.deepEqual(proof, expected);
  if (proof) assert(checkFeasibleWitness(graph, [], proof));
  // Reversing input order cannot change feasibility or the chosen endpoints.
  assert.deepEqual(
    planeWitness(
      { ...graph, edges: [...graph.edges].reverse() },
      point,
      first,
      second,
    ),
    expected,
  );
}
console.log(
  "Ten exact plane intersections pass, including fractional and empty cases",
);
