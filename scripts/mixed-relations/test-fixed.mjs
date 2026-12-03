import assert from "node:assert/strict";
import { fixedWitness } from "./fixed.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";

const q = (...values) => values.map((n) => [String(n), "1"]);
const graph = (edges, variables = ["a", "b"]) => ({ variables, edges });
const edge = (from, to, weight = 0) => ({ from, to, weight });
const row = (terms, constant = 0) => ({
  kind: "linear",
  terms: terms.map(([variable, coefficient]) => ({ variable, coefficient })),
  constant,
});
const cases = [
  [graph([edge(0, 1), edge(1, 0)]), [], q(0, 4), [true, false]],
  [graph([edge(0, 1)]), [], q(0, 0), [false, false]],
  [graph([edge(1, 0)]), [], q(0, 0), [false, false]],
  [
    graph([]),
    [
      row([
        ["a", 1],
        ["b", 1],
      ]),
    ],
    q(0, 0),
    [false, false],
  ],
  // Inequalities and a general equality together fix both coordinates.
  [
    graph([edge(0, 1), edge(0, 2)]),
    [
      row([
        ["a", 1],
        ["b", 2],
      ]),
    ],
    q(0, 0),
    [true, true],
  ],
  [
    graph([]),
    [row([["a", 2]], 1)],
    [
      ["1", "2"],
      ["0", "1"],
    ],
    [true, false],
  ],
  [graph([edge(0, 1), edge(1, 2), edge(2, 0)]), [], q(0, 0), [true, true]],
  // Slack inequalities are not tight direction constraints.
  [graph([edge(0, 1, -1), edge(1, 0, -1)]), [], q(0, 0), [false, false]],
  [graph([]), [row([["a", 1]], 2), row([["b", 1]], 3)], q(2, 3), [true, true]],
];
let checked = 0;
for (const [input, rows, point, expected] of cases) {
  for (const reversed of [false, true]) {
    const g = reversed
      ? { ...input, edges: [...input.edges].reverse() }
      : input;
    for (const [i, fixed] of expected.entries()) {
      const proof = fixedWitness(g, rows, point, i);
      assert.equal(Boolean(proof), fixed);
      if (proof) {
        checked++;
        assert(checkFixedWitness(g, rows, point, i, proof));
        assert(!checkFixedWitness(g, rows, point, i, [proof[0]]));
        assert(
          !checkFixedWitness(g, rows, point, i, [
            proof[0],
            { edges: [], probes: [] },
          ]),
        );
      }
    }
  }
}
const g = graph([edge(0, 1), edge(1, 0)]);
const proof = fixedWitness(g, [], q(0, 0), 0);
assert(!checkFixedWitness(g, [], q(1, 0), 0, proof));
assert(!checkFixedWitness(g, [], q(0, 0), 1, proof));
assert(!checkFixedWitness(g, [], q(0, 0), -1, proof));
assert(!checkFixedWitness(g, [], q(0, 0), 0, null));
assert(!checkFixedWitness(graph([edge(0, 1)]), [], q(0, 0), 0, proof));
const fractional = graph([]);
const rows = [row([["a", 2]], 1)];
const point = [
  ["1", "2"],
  ["0", "1"],
];
const fractionalProof = fixedWitness(fractional, rows, point, 0);
assert(!checkFixedWitness(fractional, [], point, 0, fractionalProof));
assert(
  !checkFixedWitness(
    fractional,
    rows,
    [
      ["1", "0"],
      ["0", "1"],
    ],
    0,
    fractionalProof,
  ),
);
assert.equal(fixedWitness(g, [], q(1, 0), 0), null);
assert.equal(fixedWitness(g, [], q(0, 0), 2), null);
assert.equal(fixedWitness(graph([], []), [], [], 0), null);
console.log(
  `${cases.length} fixed-coordinate cases and ${checked} certificates pass, including reversed inputs and tampering`,
);
