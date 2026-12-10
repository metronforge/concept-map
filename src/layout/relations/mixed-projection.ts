import { add, divide, negate, one } from "../math/rational.js";
import { scaleRow } from "./mixed-rows.js";
import type { MixedRow } from "./mixed-rows.js";

export function compact(rows: MixedRow[]): {
  rows: MixedRow[];
  conflict?: MixedRow;
} {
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

export function leastPairs(rows: MixedRow[], dimension: number): number {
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

export function project(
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
