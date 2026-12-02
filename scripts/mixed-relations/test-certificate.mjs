import assert from "node:assert/strict";
import { certificate, checkCertificate } from "./certificate.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const system = {
  variables: ["origin", "a", "b", "c"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: [
    { id: "same", from: "a", to: "b", kind: "equal", gap: 0 },
    { id: "floor", from: "a", to: "c", kind: "minimum", gap: 1 },
  ],
};
const graph = normalizeRelations(system);
const rows = [
  {
    kind: "linear",
    terms: [
      { variable: "a", coefficient: 1 },
      { variable: "b", coefficient: -2 },
      { variable: "c", coefficient: 1 },
    ],
    constant: 0,
  },
];
const proof = certificate(system, graph, rows);
assert(proof);
assert(checkCertificate(graph, rows, proof));
assert(!checkCertificate(graph, rows, { ...proof, edges: [] }));
const negative = structuredClone(proof);
negative.edges[0].weight[0] = "-1";
assert(!checkCertificate(graph, rows, negative));
const changed = structuredClone(rows);
changed[0].constant = 128;
assert(!checkCertificate(graph, changed, proof));
assert.equal(certificate(system, graph, []), null);
// Equality-only contradiction, with both positive and negative probe weights.
const fixed = (constant) => ({
  kind: "linear",
  terms: [{ variable: "a", coefficient: 1 }],
  constant,
});
const inconsistent = [fixed(0), fixed(1)];
assert(
  checkCertificate(
    graph,
    inconsistent,
    certificate(system, graph, inconsistent),
  ),
);
// A fractional multiplier is retained exactly, without rounding to the grid.
const fractional = [
  {
    kind: "linear",
    terms: [
      { variable: "a", coefficient: -2 },
      { variable: "c", coefficient: 2 },
    ],
    constant: 1,
  },
];
assert(
  checkCertificate(graph, fractional, certificate(system, graph, fractional)),
);
console.log(
  "Mixed certificates pass, including tampering and fractional weights",
);
