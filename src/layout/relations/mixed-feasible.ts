import {
  add,
  divide,
  multiply,
  negate,
  ratio,
  zero,
} from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import { solveLinearEqualities } from "../math/linear.js";
import type { LinearRelation } from "../math/linear.js";
import type { MixedGraph, MixedRow } from "./mixed-rows.js";
import { compact, leastPairs, project } from "./mixed-projection.js";

const subtract = (a: Rational, b: Rational): Rational => add(a, negate(b));

function budget(maxRows: number): void {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
}

function parameterRows(
  graph: MixedGraph,
  point: Rational[],
  basis: Rational[][],
): MixedRow[] {
  if (
    point.length !== graph.variables.length ||
    basis.some((d) => d.length !== point.length)
  )
    throw new Error("Mixed affine dimensions must match variables");
  const values = [zero, ...point];
  const directions = basis.map((d) => [zero, ...d]);
  return graph.edges.map(({ from, to, weight }) => {
    if (
      ![from, to].every(
        (v) => Number.isSafeInteger(v) && v >= 0 && v < values.length,
      ) ||
      !Number.isSafeInteger(weight)
    )
      throw new RangeError("Invalid normalized mixed bound");
    return {
      cells: [
        ...directions.map((d) => subtract(d[to], d[from])),
        subtract(ratio(BigInt(weight)), subtract(values[to], values[from])),
      ],
      weights: [],
    };
  });
}

function restore(
  rows: MixedRow[],
  index: number,
  values: Rational[],
): Rational[] | null {
  let lower: Rational | null = null;
  let upper: Rational | null = null;
  for (const { cells } of rows) {
    if (cells[index].numerator === 0n) continue;
    const coefficients = cells.slice(0, -1).filter((_, i) => i !== index);
    const used = coefficients.reduce(
      (sum, v, i) => add(sum, multiply(v, values[i])),
      zero,
    );
    const bound = divide(subtract(cells.at(-1)!, used), cells[index]);
    if (cells[index].numerator > 0n) {
      if (lower === null || subtract(bound, lower).numerator > 0n)
        lower = bound;
    } else if (upper === null || subtract(bound, upper).numerator < 0n)
      upper = bound;
  }
  if (lower !== null && upper !== null && subtract(lower, upper).numerator > 0n)
    return null;
  const value =
    lower !== null && lower.numerator > 0n
      ? lower
      : upper !== null && upper.numerator < 0n
        ? upper
        : zero;
  return [...values.slice(0, index), value, ...values.slice(index)];
}

function parameters(
  pending: MixedRow[],
  dimension: number,
  remaining: number,
): Rational[] | null {
  const frames: { rows: MixedRow[]; index: number }[] = [];
  for (let size = dimension; size >= 0; size--) {
    const { rows, conflict } = compact(pending);
    if (conflict) return null;
    if (size === 0) break;
    const index = leastPairs(rows, size);
    const next = project(rows, index, remaining);
    if (!next) return null;
    remaining -= next.length;
    frames.push({ rows, index });
    pending = next;
  }
  let values: Rational[] = [];
  for (const { rows, index } of frames.reverse()) {
    const next = restore(rows, index, values);
    if (!next) return null;
    values = next;
  }
  return values;
}

/** Search an affine space for a point meeting normalized tick bounds.
 * Counts input and projected rows before compaction; null carries no status.
 * The caller must check equalities and bounds independently. The budget does
 * not bound rational bit size, input width, equality elimination or time.
 */
export function projectAffineFeasible(
  graph: MixedGraph,
  point: Rational[],
  basis: Rational[][],
  maxRows: number,
): Rational[] | null {
  budget(maxRows);
  if (graph.edges.length > maxRows) return null;
  const result = parameters(
    parameterRows(graph, point, basis),
    basis.length,
    maxRows - graph.edges.length,
  );
  if (result === null) return null;
  return point.map((value, i) =>
    result.reduce(
      (sum, parameter, j) => add(sum, multiply(parameter, basis[j][i])),
      value,
    ),
  );
}

/** Exact rational feasibility search; null means no point, including exhaustion.
 * Equalities cost two input rows each, as in the contradiction projection.
 * This does not prove grid feasibility, uniqueness or infeasibility.
 */
export function projectMixedFeasible(
  graph: MixedGraph,
  equalities: LinearRelation[],
  maxRows: number,
): Rational[] | null {
  budget(maxRows);
  const remaining = maxRows - 2 * equalities.length;
  if (remaining < graph.edges.length) return null;
  const result = solveLinearEqualities(graph.variables, equalities);
  if (result.status === "contradictory") return null;
  const point =
    result.status === "determined" ? result.values : result.particular;
  const basis = result.status === "determined" ? [] : result.basis;
  return projectAffineFeasible(graph, point, basis, remaining);
}
