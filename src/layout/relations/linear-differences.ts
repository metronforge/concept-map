import { relationBounds } from "./bounds.js";
import { normalizeRelations } from "./normalize.js";
import { solveRelations } from "./solve.js";
import { solveLinearEqualities } from "./linear.js";
import { checkLinearEqualities } from "./check-linear.js";
import type { LinearRelation } from "./linear.js";
import type { RelationSystem } from "./types.js";

export interface SubstitutedLinear {
  fixed: Record<string, number>;
  variables: string[];
  relations: LinearRelation[];
}

function substitute(
  relation: LinearRelation,
  fixed: Record<string, number>,
): LinearRelation {
  if (
    typeof relation.constant !== "bigint" &&
    !Number.isSafeInteger(relation.constant)
  )
    throw new RangeError("Unsafe linear constant");
  let constant = BigInt(relation.constant);
  const terms = relation.terms.filter(({ variable, coefficient }) => {
    if (typeof coefficient !== "bigint" && !Number.isSafeInteger(coefficient))
      throw new RangeError("Unsafe linear coefficient");
    if (!Object.hasOwn(fixed, variable)) return true;
    constant -= BigInt(coefficient) * BigInt(fixed[variable]);
    return false;
  });
  const value = Number(constant);
  if (!Number.isSafeInteger(value)) return { kind: "linear", terms, constant };
  return { kind: "linear", terms, constant: value };
}

/** Substitute only two-sided fixed coordinates, in exact 1/64 ticks. */
export function substituteDeterminedLinear(
  system: RelationSystem,
  relations: LinearRelation[],
): SubstitutedLinear | null {
  if (solveRelations(system).status === "contradictory") return null;
  const bounds = relationBounds(normalizeRelations(system));
  const fixed: Record<string, number> = {};
  for (const bound of bounds)
    if (bound.determined) fixed[bound.variable] = bound.lower!;
  return {
    fixed,
    variables: bounds
      .filter((bound) => !bound.determined)
      .map((bound) => bound.variable),
    relations: relations.map((relation) => substitute(relation, fixed)),
  };
}

/** Solve the equality remainder without letting it determine free difference coordinates. */
export function solveWithDifferences(
  system: RelationSystem,
  relations: LinearRelation[],
): {
  status: "determined" | "underdetermined" | "contradictory";
  certificate: ReturnType<typeof solveLinearEqualities>;
} | null {
  const remainder = substituteDeterminedLinear(system, relations);
  if (!remainder) return null;
  const { variables, relations: equations } = remainder;
  const certificate = solveLinearEqualities(variables, equations);
  if (!checkLinearEqualities(variables, equations, certificate))
    throw new Error("Invalid linear equality certificate");
  const status =
    certificate.status === "contradictory"
      ? "contradictory"
      : variables.length
        ? "underdetermined"
        : "determined";
  return { status, certificate };
}
