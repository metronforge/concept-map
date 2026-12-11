import { useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import type { Scope } from "../math/scope.js";
import type { LinearRelation } from "../math/linear.js";
import { ratio } from "../math/rational.js";
import { lowerBound } from "./stated-exclusion-premises.js";
import { ORIGIN, type AxisModel } from "./stated-model.js";
import type { Axis, RowOrigin } from "./stated-rows.js";
import type { RelationGraph } from "../math/types.js";

export const conditional = (
  model: AxisModel,
  origin: RowOrigin | undefined,
  id: string | undefined,
) =>
  (origin?.origin === "engine" || origin?.origin === "structural") &&
  !(id !== undefined && model.sourceOccurrences?.has(id));

export function coordinates(parent: Scope) {
  return new Map(
    parent.model.space.coordinates.map(({ id }, index) => [id, index]),
  );
}

function project(
  row: LinearRelation,
  axis: Axis,
  dimension: number,
  address: ReadonlyMap<string, number>,
  shift: bigint,
) {
  const coefficients = Array<bigint>(dimension).fill(0n);
  let bound = BigInt(row.constant);
  for (const { variable, coefficient } of row.terms) {
    if (variable === ORIGIN) continue;
    const index = address.get(JSON.stringify([variable, axis]));
    if (index === undefined) return;
    const weight = BigInt(coefficient);
    coefficients[index]! += weight;
    // x(local) = x(original) - shift for original node coordinates.
    bound += weight * shift;
  }
  return { coefficients, bound };
}

function toPremise(
  row: NonNullable<ReturnType<typeof project>>,
  index: number,
  origin: string,
  anchor: boolean,
) {
  return {
    id: `conditional:${origin.split(":")[1]}:${index}`,
    origin,
    row: {
      coefficients: row.coefficients.map((value) => ratio(value)),
      bound: ratio(row.bound),
      relation: anchor ? ("eq" as const) : ("le" as const),
    },
  };
}

export function premises(
  graph: RelationGraph,
  model: AxisModel,
  axis: Axis,
  dimension: number,
  address: ReadonlyMap<string, number>,
  shift: bigint,
) {
  const occurrences = [];
  for (const [index, edge] of graph.edges.entries()) {
    const source = model.relationOrigins.get(edge.source.id);
    if (!source || !conditional(model, source, edge.source.id)) continue;
    const anchor = edge.source.kind === "anchor";
    if (anchor && edge.source.reverse) continue;
    const row = project(
      lowerBound(edge, graph),
      axis,
      dimension,
      address,
      shift,
    );
    if (!row) return;
    occurrences.push(
      toPremise(
        row,
        index,
        `${source.origin}:${axis}:${edge.source.id}`,
        anchor,
      ),
    );
  }
  return {
    occurrences,
    formula: {
      kind: "and",
      children: occurrences.map(({ id }) => ({ kind: "atom", occurrence: id })),
    },
  };
}

function matches(
  occurrence: Occurrence,
  row: NonNullable<ReturnType<typeof project>>,
  relation: "eq" | "le",
) {
  if (relation === "eq" && occurrence.row.relation !== "eq") return;
  for (const sign of occurrence.row.relation === "eq" ? [1n, -1n] : [1n]) {
    if (
      occurrence.row.bound.numerator * sign === row.bound &&
      occurrence.row.coefficients.every(
        ({ numerator }, i) => numerator * sign === row.coefficients[i],
      )
    )
      return { occurrence, scale: ratio(sign) };
  }
}

export function branchRows(scope: Scope) {
  const own = scope.branch.kind === "and" && scope.branch.children[1];
  return own && own.kind === "and"
    ? own.children.flatMap((node) =>
        node.kind === "atom" ? [node.occurrence] : [],
      )
    : [];
}

export function matchConditional(
  row: LinearRelation,
  relation: "eq" | "le",
  axis: Axis,
  dimension: number,
  address: ReadonlyMap<string, number>,
  shift: bigint,
  atoms: readonly Occurrence[],
  budget: Budget,
) {
  useBudget(() => budget.charge({ work: 1 + dimension * (atoms.length + 1) }));
  const original = project(row, axis, dimension, address, shift);
  if (!original) return;
  for (const atom of atoms) {
    const mapped = matches(atom, original, relation);
    if (mapped) return mapped;
  }
}
