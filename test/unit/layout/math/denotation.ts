import type { Scope } from "../../../../src/layout/math/scope.js";
import type { Formula } from "../../../../src/layout/math/formula.js";
import type { Model } from "../../../../src/layout/math/ledger.js";
import type { ExactVector } from "../../../../src/layout/math/values.js";

// Independent direct evaluation for small fixtures, without solver or ratio().
export function holds(formula: Formula, point: ExactVector): boolean {
  switch (formula.kind) {
    case "true":
      return true;
    case "false":
      return false;
    case "and":
      return formula.children.every((child) => holds(child, point));
    case "or":
      return formula.children.some((child) => holds(child, point));
    case "atom": {
      const { coefficients, bound, relation } = formula.occurrence.row;
      let numerator = -bound.numerator;
      let denominator = bound.denominator;
      for (const [index, coefficient] of coefficients.entries()) {
        const value = point[index];
        const n = value.numerator * coefficient.numerator;
        const d = value.denominator * coefficient.denominator;
        numerator = numerator * d + denominator * n;
        denominator *= d;
      }
      return relation === "eq" ? numerator === 0n : numerator <= 0n;
    }
  }
}

export function inModel(model: Model, point: ExactVector) {
  return model.ledger.groups.every((group) => holds(group.formula, point));
}

export const r = (numerator: bigint, denominator = 1n) => ({
  numerator,
  denominator,
});

export function row(id: string, bound: bigint, relation: "eq" | "le" = "eq") {
  return {
    id,
    origin: `source:${id}`,
    row: { coefficients: [r(1n)], relation, bound: r(bound) },
  };
}

export const atom = (occurrence: string) => ({ kind: "atom", occurrence });

export function inScope(scope: Scope, point: ExactVector): boolean {
  if (
    !inModel(scope.model, point) ||
    !holds(scope.branch, point) ||
    !holds(scope.selection, point)
  )
    return false;
  if (scope.domain.kind === "rational") return true;
  const { step } = scope.domain;
  return point.every(
    (x) =>
      (x.numerator * step.denominator) % (x.denominator * step.numerator) ===
      0n,
  );
}
