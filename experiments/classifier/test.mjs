import assert from "node:assert/strict";
import { bundle, relations } from "./support.mjs";
const {
  module: { createStream, integer },
} = await bundle("experiments/classifier/stream.ts");
const {
  module: { checkRow },
} = await bundle("experiments/classifier/check-row.ts");
const {
  module: { solveLinearEqualities },
} = await bundle("src/layout/relations/linear.ts");
const {
  module: { checkLinearEqualities },
} = await bundle("src/layout/relations/check-linear.ts");
let prefixes = 0,
  rowCertificates = 0,
  tampered = 0,
  closed = 0;
const statuses = { determined: 0, underdetermined: 0, contradictory: 0 };
const verdicts = { "new-direction": 0, redundant: 0, contradictory: 0 };
function run(matrix, right, n) {
  const vars = Array.from({ length: n }, (_, i) => `x${i}`);
  const source = relations(matrix, right);
  const equations = matrix.map((a, i) => ({
    a: a.map(integer),
    b: integer(right[i]),
  }));
  const stream = createStream(n);
  for (let i = 0; i <= matrix.length; i++) {
    if (i) {
      const row = stream.insert(equations[i - 1]);
      if (row.status === "closed") closed++;
      else {
        assert.ok(checkRow(equations.slice(0, i), row));
        verdicts[row.status]++;
        rowCertificates++;
        const bad =
          row.status === "new-direction"
            ? { ...row, direction: row.direction.map(() => integer(0)) }
            : { ...row, weights: row.weights.map(() => integer(0)) };
        assert.equal(checkRow(equations.slice(0, i), bad), false);
        tampered++;
      }
    }
    const expected = solveLinearEqualities(vars, source.slice(0, i));
    const actual = stream.result();
    if (actual.status === "contradictory")
      actual.witness.push(
        ...Array.from({ length: i - actual.witness.length }, () => integer(0)),
      );
    assert.equal(actual.status, expected.status);
    assert.ok(checkLinearEqualities(vars, source.slice(0, i), expected));
    assert.ok(checkLinearEqualities(vars, source.slice(0, i), actual));
    statuses[actual.status]++;
    prefixes++;
  }
}
run([], [], 0);
run([[], [], []], [0, 1, 0], 0);
run(
  [
    [1, 1],
    [2, 2],
    [1, 1],
    [0, 1],
  ],
  [3, 6, 4, 1],
  2,
);
run(
  [
    [9007199254740993n, 1n],
    [9007199254740992n, 1n],
  ],
  [1n, 2n],
  2,
);
let seed = 95;
const random = (max) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed % max;
};
for (let trial = 0; trial < 600; trial++) {
  const n = 1 + random(6),
    m = 1 + random(12);
  const x = Array.from({ length: n }, () => random(9) - 4);
  const matrix = Array.from({ length: m }, () =>
    Array.from({ length: n }, (_, j) =>
      trial % 3 === 0 && j === n - 1 ? 0 : random(7) - 3,
    ),
  );
  const right = matrix.map((row) => row.reduce((s, a, j) => s + a * x[j], 0));
  if (trial % 3 === 1) {
    matrix.push([...matrix[0]]);
    right.push(right[0] + 1);
  }
  run(matrix, right, n);
  run([...matrix].reverse(), [...right].reverse(), n);
}
assert.throws(() => integer(Number.MAX_SAFE_INTEGER + 1), RangeError);
assert.throws(() => createStream(-1), RangeError);
assert.throws(
  () => createStream(2).insert({ a: [integer(1)], b: integer(0) }),
  RangeError,
);
assert.ok(Object.values(statuses).every((n) => n > 0));
assert.ok(Object.values(verdicts).every((n) => n > 0));
console.log(
  JSON.stringify(
    {
      seed: 95,
      randomSystems: 1200,
      prefixes,
      rowCertificates,
      tampered,
      closed,
      statuses,
      verdicts,
    },
    null,
    2,
  ),
);
