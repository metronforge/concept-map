import assert from "node:assert/strict";
import { projectionCertificate } from "./project-certificate.mjs";
import { certificate, checkCertificate } from "./certificate.mjs";

// Neither bound alone conflicts with a+b=3. Their combination does.
const system = {
  variables: ["a", "b"].map((id) => ({ id, size: 0 })),
  anchors: [],
  relations: [],
};
const graph = { variables: ["a", "b"] };
graph.edges = [
  { from: 1, to: 0, weight: -1, source: { kind: "minimum", id: "a" } },
  { from: 2, to: 0, weight: -1, source: { kind: "minimum", id: "b" } },
];
const row = (constant) => ({
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 2 },
    { variable: "b", coefficient: 2 },
  ],
  constant,
});
assert.equal(certificate(system, graph, [row(6)]), null);
for (const edges of [graph.edges, [...graph.edges].reverse()]) {
  const input = { ...graph, edges };
  const proof = projectionCertificate(input, [row(6)]);
  assert(checkCertificate(input, [row(6)], proof));
  assert(proof.edges.length === 2);
  assert(!checkCertificate(input, [row(4)], proof));
  assert(
    !checkCertificate(input, [row(6)], {
      ...proof,
      edges: proof.edges.slice(1),
    }),
  );
  assert.equal(projectionCertificate(input, [row(4)]), null);
  assert.equal(projectionCertificate(input, [row(0)]), null);
}
// Keeping a weaker parallel row would hide this conflict.
const parallel = {
  ...graph,
  edges: [...graph.edges, { from: 1, to: 0, weight: -2 }],
};
assert(
  checkCertificate(
    parallel,
    [row(6)],
    projectionCertificate(parallel, [row(6)]),
  ),
);
// A source equality is represented by its two input bound directions.
const fixedGraph = {
  variables: ["a"],
  edges: [
    { from: 0, to: 1, weight: 2 },
    { from: 1, to: 0, weight: -2 },
  ],
};
const fractionalRow = {
  kind: "linear",
  terms: [{ variable: "a", coefficient: 3 }],
  constant: 7,
};
const fractionalProof = projectionCertificate(fixedGraph, [fractionalRow]);
assert(checkCertificate(fixedGraph, [fractionalRow], fractionalProof));
assert(
  fractionalProof.probes.some(
    ({ weight: [, denominator] }) => denominator !== "1",
  ),
);
// Equality-only contradictions require signed weights; one-sided bounds do not.
assert(
  checkCertificate(
    graph,
    [row(0), row(1)],
    projectionCertificate(graph, [row(0), row(1)]),
  ),
);
assert.equal(
  projectionCertificate(
    { variables: ["a"], edges: [{ from: 0, to: 1, weight: 10 }] },
    [],
  ),
  null,
);
assert.equal(projectionCertificate({ variables: [], edges: [] }, []), null);
const constantGraph = { variables: [], edges: [{ from: 0, to: 0, weight: 1 }] };
assert(
  checkCertificate(constantGraph, [], projectionCertificate(constantGraph, [])),
);
// Duplicate terms accumulate; empty and tautological rows survive safely.
const duplicate = {
  kind: "linear",
  terms: [
    { variable: "a", coefficient: 1 },
    { variable: "a", coefficient: -1 },
  ],
  constant: 1,
};
assert(
  checkCertificate(
    graph,
    [duplicate],
    projectionCertificate(graph, [duplicate]),
  ),
);
console.log(
  "Projection certificates pass coupled bounds, exact weights and tampering checks",
);
