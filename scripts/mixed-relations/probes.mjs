import assert from "node:assert/strict";
import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import { checkLinearEqualities } from "../../dist/layout/relations/check-linear.js";
import {
  solveWithDifferences,
  substituteDeterminedLinear,
} from "../../dist/layout/relations/linear-differences.js";
import { add, multiply, ratio } from "../../dist/layout/relations/rational.js";

const equation = (terms, constant = 0) => ({ kind: "linear", terms, constant });
const term = (variable, coefficient) => ({ variable, coefficient });

// These are prospective constraints on existing boxes, NOT authored intent or
// the scalar output-only derivations currently supported by derivePositions.
export function probes(nodes) {
  const ids = nodes.map((n) => n.id);
  const midpoint = (a, b, c) => equation([term(a, 1), term(b, -2), term(c, 1)]);
  return [
    ...(ids.length >= 3
      ? [{ name: "midpoint", rows: [midpoint(...ids.slice(0, 3))] }]
      : []),
    ...(ids.length >= 4
      ? [
          {
            name: "equal-spacing",
            rows: [midpoint(...ids.slice(0, 3)), midpoint(...ids.slice(1, 4))],
          },
        ]
      : []),
  ];
}

function equalityRows(system, graph) {
  return graph.edges
    .filter(
      (e) =>
        !e.source.reverse &&
        (e.source.kind === "anchor" ||
          system.relations.find((r) => r.id === e.source.id)?.kind === "equal"),
    )
    .map((e) =>
      equation(
        [
          ...(e.to ? [term(graph.variables[e.to - 1], 1)] : []),
          ...(e.from ? [term(graph.variables[e.from - 1], -1)] : []),
        ],
        e.weight,
      ),
    );
}

function checkedSolve(variables, rows) {
  const result = solveLinearEqualities(variables, rows);
  assert(checkLinearEqualities(variables, rows, result));
  return result;
}

function violates(graph, result) {
  if (result.status === "contradictory") return null;
  const values = [ratio(0n), ...(result.values ?? result.particular)];
  const basis = (result.basis ?? []).map((v) => [ratio(0n), ...v]);
  return graph.edges
    .filter((e) => {
      // An inequality is impossible if EVERY exact equality solution has
      // this same, insufficient gap. A single bad particular is not enough.
      const fixedGap = basis.every((v) => {
        const gap = add(v[e.to], multiply(ratio(-1n), v[e.from]));
        return gap.numerator === 0n;
      });
      const gap = add(values[e.to], multiply(ratio(-1n), values[e.from]));
      return fixedGap && gap.numerator < BigInt(e.weight) * gap.denominator;
    })
    .map((e) => e.source);
}

export function auditProbe(system, graph, probe) {
  const remainder = substituteDeterminedLinear(system, probe.rows);
  const current = solveWithDifferences(system, probe.rows);
  const equalities = [
    ...equalityRows(system, graph),
    ...Object.entries(remainder.fixed).map(([id, ticks]) =>
      equation([term(id, 1)], ticks),
    ),
  ];
  const before = checkedSolve(graph.variables, equalities);
  const combined = checkedSolve(graph.variables, [
    ...equalities,
    ...probe.rows,
  ]);
  const free = new Set(remainder.variables);
  const support = new Set(
    probe.rows.flatMap((r) => r.terms.map((t) => t.variable)),
  );
  const violations = violates(graph, combined);
  return {
    name: probe.name,
    rows: probe.rows,
    freeSupport: [...support].filter((id) => free.has(id)),
    coupling: system.relations
      .filter((r) => support.has(r.from) || support.has(r.to))
      .map((r) => [r.id, r.kind, r.from, r.to]),
    currentStatus: current.status,
    remainderStatus: current.certificate.status,
    remainderDimension:
      current.certificate.status === "contradictory"
        ? null
        : (current.certificate.basis?.length ?? 0),
    withDifferenceEqualities: combined.status,
    equalityDimensions: [before, combined].map((r) =>
      r.status === "contradictory" ? null : (r.basis?.length ?? 0),
    ),
    // A contradiction in the equality subset proves a mixed contradiction.
    // Fixed gaps can refute an inequality even with other coordinates free.
    // Absence of such a gap does not prove mixed feasibility.
    mixedConclusion:
      combined.status === "contradictory" || violations?.length
        ? "contradictory"
        : combined.status === "determined"
          ? "determined-over-rationals"
          : "not-decided",
    violations,
  };
}
