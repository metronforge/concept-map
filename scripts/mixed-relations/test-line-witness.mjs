import assert from "node:assert/strict";
import { ratio } from "../../dist/layout/relations/rational.js";
import { lineWitness } from "./line-witness.mjs";

// A zero vertex is implicit. Bounds below use integer ticks.
const graph = (edges) => ({
  variables: ["x", "y"],
  edges: edges.map(([from, to, weight]) => ({ from, to, weight })),
});
const q = (...values) => values.map((v) => ratio(BigInt(v)));
const cases = [
  // 3 <= x <= 4 along x=2t: choose x=3 at the fractional t=3/2.
  [
    [
      [0, 1, 3],
      [1, 0, -4],
    ],
    q(0, 0),
    q(2, 0),
    [
      ["3", "1"],
      ["0", "1"],
    ],
  ],
  // Same interval, opposite direction: both slope signs must agree.
  [
    [
      [0, 1, 3],
      [1, 0, -4],
    ],
    q(0, 0),
    q(-2, 0),
    [
      ["3", "1"],
      ["0", "1"],
    ],
  ],
  // x <= -3 needs a negative parameter; y retains a fractional coordinate.
  [
    [[1, 0, 3]],
    q(0, 0),
    q(2, 1),
    [
      ["-3", "1"],
      ["-3", "2"],
    ],
  ],
  // An already feasible point stays at parameter zero.
  [
    [
      [0, 1, 3],
      [1, 0, -4],
    ],
    q(4, 7),
    q(1, 1),
    [
      ["4", "1"],
      ["7", "1"],
    ],
  ],
  // Tight bounds, with both coordinates moving together.
  [
    [
      [0, 1, 3],
      [1, 0, -3],
    ],
    q(0, 0),
    q(1, 1),
    [
      ["3", "1"],
      ["3", "1"],
    ],
  ],
  // Empty interval is not evidence of mixed infeasibility.
  [
    [
      [0, 1, 4],
      [1, 0, -3],
    ],
    q(0, 0),
    q(1, 1),
    null,
  ],
  // A violated constant row rules out this direction only.
  [[[0, 1, 1]], q(0, 0), q(0, 1), null],
  // Unconstrained and valid constant rows have no finite endpoint.
  [
    [],
    q(2, 3),
    q(0, 1),
    [
      ["2", "1"],
      ["3", "1"],
    ],
  ],
  [
    [[1, 2, 1]],
    q(2, 3),
    q(1, 1),
    [
      ["2", "1"],
      ["3", "1"],
    ],
  ],
];
for (const [edges, point, direction, expected] of cases)
  assert.deepEqual(lineWitness(graph(edges), point, direction), expected);
console.log(
  "Nine exact line intervals pass, including empty and fractional cases",
);
