import { add, divide, negate, one } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import { mixedRows, scaleRow } from "./mixed-rows.js";
import type { MixedGraph, MixedRow, MixedFarkasWitness } from "./mixed-rows.js";

function compact(rows: MixedRow[]): { rows: MixedRow[]; conflict?: MixedRow } {
  const unique = new Map<string, MixedRow>();
  for (const row of rows) {
    const pivot = row.cells.slice(0, -1).find((v) => v.numerator !== 0n);
    if (!pivot) {
      if (row.cells.at(-1)!.numerator > 0n) return { rows: [], conflict: row };
      continue;
    }
    const normalized = scaleRow(
      row,
      divide(one, pivot.numerator > 0n ? pivot : negate(pivot)),
    );
    const key = normalized.cells
      .slice(0, -1)
      .map((v) => `${v.numerator};${v.denominator}`)
      .join(";");
    const prior = unique.get(key);
    if (
      !prior ||
      add(normalized.cells.at(-1)!, negate(prior.cells.at(-1)!)).numerator > 0n
    )
      unique.set(key, normalized);
  }
  return { rows: [...unique.values()] };
}

function leastPairs(rows: MixedRow[], dimension: number): number {
  let index = 0;
  let cost = Infinity;
  for (let i = 0; i < dimension; i++) {
    const lower = rows.filter((r) => r.cells[i].numerator > 0n).length;
    const upper = rows.filter((r) => r.cells[i].numerator < 0n).length;
    if (lower * upper < cost) {
      index = i;
      cost = lower * upper;
    }
  }
  return index;
}

const sumRows = (low: MixedRow, high: MixedRow): MixedRow => ({
  cells: low.cells.map((v, i) => add(v, high.cells[i])),
  weights: low.weights.map((v, i) => add(v, high.weights[i])),
});

function project(
  rows: MixedRow[],
  index: number,
  remaining: number,
): MixedRow[] | null {
  const lower: MixedRow[] = [];
  const upper: MixedRow[] = [];
  const next: MixedRow[] = [];
  for (const row of rows) {
    const coefficient = row.cells[index];
    const rest = { ...row, cells: row.cells.filter((_, i) => i !== index) };
    if (coefficient.numerator === 0n) {
      if (next.length >= remaining) return null;
      next.push(rest);
    } else {
      const positive = coefficient.numerator > 0n;
      (positive ? lower : upper).push(
        scaleRow(
          rest,
          divide(one, positive ? coefficient : negate(coefficient)),
        ),
      );
    }
  }
  if (lower.length * upper.length > remaining - next.length) return null;
  for (const low of lower)
    for (const high of upper) next.push(sumRows(low, high));
  return next;
}

/** Exact Farkas search on normalized tick bounds and integer equalities.
 * maxRows bounds the total input + projected rows, before compaction. Null
 * means no proof, including budget exhaustion; it never implies feasibility.
 * Rational bit size and input width are not bounded by this row budget.
 */
export function projectMixedContradiction(
  graph: MixedGraph,
  equalities: LinearRelation[],
  maxRows: number,
): MixedFarkasWitness | null {
  if (!Number.isSafeInteger(maxRows) || maxRows < 0)
    throw new RangeError(
      "Mixed projection row budget must be a nonnegative safe integer",
    );
  let remaining = maxRows - graph.edges.length - 2 * equalities.length;
  if (remaining < 0) return null;
  let pending = mixedRows(graph, equalities);
  for (let dimension = graph.variables.length; dimension >= 0; dimension--) {
    const { rows, conflict } = compact(pending);
    if (conflict)
      return {
        bounds: conflict.weights.slice(0, graph.edges.length),
        equalities: conflict.weights.slice(graph.edges.length),
      };
    if (dimension === 0 || rows.length === 0) return null;
    const next = project(rows, leastPairs(rows, dimension), remaining);
    if (!next) return null;
    remaining -= next.length;
    pending = next;
  }
  return null;
}
