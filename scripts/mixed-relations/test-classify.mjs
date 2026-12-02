import assert from "node:assert/strict";
import { classifyMixed } from "./classify.mjs";
import { checkMixedResult } from "./check-classify.mjs";

const system = (
  relations = [],
  anchors = [{ id: "a", variable: "a", position: 0 }],
  ids = ["a", "b"],
) => ({
  variables: ids.map((id) => ({ id, size: 0 })),
  anchors,
  relations,
});
const edge = (from, to, gap = 0) => ({
  id: `${from}-${to}`,
  kind: "minimum",
  from,
  to,
  gap: gap / 64,
});
const pin = (variable, position = 0) => ({ id: variable, variable, position });
const row = (terms, constant = 0) => ({
  kind: "linear",
  terms: terms.map(([variable, coefficient]) => ({ variable, coefficient })),
  constant,
});
// These literal statuses catch mistaking a failed motion search for uniqueness,
// a failed point search for contradiction, or equality rank for mixed rank.
const cases = [
  [system(), [], "underdetermined"],
  [system([], [pin("a"), pin("b", 1)]), [], "determined"],
  [system([edge("a", "b", 1), edge("b", "a", 1)]), [], "contradictory"],
  [system([edge("a", "b")], [pin("a")]), [row([["b", 2]], 1)], "determined"],
  [
    system([edge("a", "b")], [pin("a")]),
    [row([["b", 2]], -1)],
    "contradictory",
  ],
  // Neither a general equality nor nonnegative bounds alone fix b and c.
  [
    system([edge("a", "b"), edge("a", "c")], [pin("a")], ["a", "b", "c"]),
    [
      row([
        ["b", 1],
        ["c", 2],
      ]),
    ],
    "determined",
  ],
  [
    system([edge("b", "c"), edge("c", "b")], [pin("a")], ["a", "b", "c"]),
    [],
    "underdetermined",
  ],
  [system([], [pin("a")], ["a"]), [], "determined"],
  [system(), [row([], 1)], "contradictory"],
];
for (const [input, rows, status] of cases) {
  for (const reversed of [false, true]) {
    const source = {
      ...input,
      relations: reversed ? [...input.relations].reverse() : input.relations,
    };
    const result = classifyMixed(source, rows);
    assert.equal(result?.status, status);
    assert(checkMixedResult(source, rows, JSON.parse(JSON.stringify(result))));
    assert(!checkMixedResult(source, rows, { ...result, status: "unknown" }));
    if (status === "determined" && input.variables.length) {
      assert(
        !checkMixedResult(source, rows, {
          ...result,
          fixed: result.fixed.slice(1),
        }),
      );
      assert(
        !checkMixedResult(source, rows, {
          ...result,
          fixed: result.fixed.map(() => null),
        }),
      );
      const changed = structuredClone(result);
      changed.point[0][0] = String(BigInt(changed.point[0][0]) + 1n);
      assert(!checkMixedResult(source, rows, changed));
    }
    if (status === "underdetermined") {
      assert(
        !checkMixedResult(source, rows, {
          ...result,
          values: [result.values[0], result.values[0]],
        }),
      );
      assert(
        !checkMixedResult(source, rows, {
          status: "determined",
          point: result.values[0],
          fixed: source.variables.map(() => null),
        }),
      );
    }
    if (status === "contradictory") {
      assert(
        !checkMixedResult(source, rows, {
          status,
          proof: { edges: [], probes: [] },
        }),
      );
    }
  }
}
const fractional = classifyMixed(cases[3][0], cases[3][1]);
assert.deepEqual(fractional.point, [
  ["0", "1"],
  ["1", "2"],
]);
assert(!checkMixedResult(system(), [], fractional));
assert(!checkMixedResult(system(), [], null));
assert.throws(() => classifyMixed(system([], []), []), /anchor/);
assert(!checkMixedResult(system([], []), [], fractional));
console.log(`${cases.length} mixed status cases pass in both source orders`);
