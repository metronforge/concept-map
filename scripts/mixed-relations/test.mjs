import assert from "node:assert/strict";
import { auditProbe } from "./probes.mjs";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const system = {
  variables: ["origin", "a", "b"].map((id) => ({ id, size: 0 })),
  anchors: [{ id: "pin", variable: "origin", position: 0 }],
  relations: [
    { id: "floor", from: "origin", to: "a", kind: "minimum", gap: 10 / 64 },
  ],
};
const row = (variable, coefficient, constant) => ({
  kind: "linear",
  terms: [{ variable, coefficient }],
  constant,
});
function audit(input, rows) {
  return auditProbe(input, normalizeRelations(input), { name: "test", rows });
}

// A poor equality particular is not proof that all solutions violate the floor.
assert.equal(audit(system, []).mixedConclusion, "not-decided");
assert.equal(audit(system, [row("a", 1, 20)]).mixedConclusion, "not-decided");
// Free unrelated b does not prevent a fixed-gap contradiction at a.
const conflict = audit(system, [row("a", 1, 5)]);
assert.equal(conflict.currentStatus, "underdetermined");
assert.equal(conflict.mixedConclusion, "contradictory");
assert.deepEqual(conflict.violations, [
  { kind: "relation", id: "floor", reverse: false },
]);
const equal = {
  ...system,
  relations: [
    ...system.relations,
    { id: "same", from: "a", to: "b", kind: "equal", gap: 0 },
  ],
};
assert.equal(audit(equal, [row("b", 1, 5)]).mixedConclusion, "contradictory");
const incompatible = audit(equal, [row("a", 1, 10), row("b", 1, 20)]);
assert.equal(incompatible.withDifferenceEqualities, "contradictory");
assert.equal(incompatible.mixedConclusion, "contradictory");
// Rational feasibility is not a claim of a grid solution (a = 10.5 ticks).
const rational = audit(system, [row("a", 2, 21), row("b", 1, 0)]);
assert.equal(rational.mixedConclusion, "determined-over-rationals");
assert.deepEqual(rational.violations, []);
console.log(
  "Six diagnostic cases passed, including free and fractional coordinates",
);
