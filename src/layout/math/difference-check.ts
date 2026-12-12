/**
 * Whether rows of the placement state contradict each other, when every row
 * is a difference bound: k·x_u − k·x_v ≥ b, k·x_u ≥ b or k·x_u ≤ b, and the
 * same with "=" as two bounds. Such rows have a rational point exactly when
 * their constraint graph has no cycle of positive weight, so a longest-path
 * pass on integers answers the question the exact simplex would answer.
 */
import type { PlacementRow } from "./placement-state.js";

interface Edge {
  readonly from: number;
  readonly to: number;
  /** x_to − x_from ≥ weight / scale. */
  readonly weight: bigint;
  readonly scale: bigint;
}

const ZERO = 0;

/** One or two edges, or undefined when the row is not a difference bound. */
function edges(
  row: PlacementRow,
  index: (coordinate: string) => number,
): Edge[] | undefined {
  const [first, second, ...more] = row.terms;
  if (more.length) return undefined;
  if (!first) return [];
  const [u, a] = first;
  const [v, b] = second ?? [undefined, -a];
  if (b !== -a) return undefined;
  const k = a > 0n ? a : -a;
  // a > 0: x_u − x_v ≥ bound / a; a < 0: x_v − x_u ≥ bound / k.
  const [to, from] = a > 0n ? [u, v] : [v, u];
  const edge = (f: string | undefined, t: string | undefined, w: bigint) => ({
    from: f === undefined ? ZERO : index(f),
    to: t === undefined ? ZERO : index(t),
    weight: w,
    scale: k,
  });
  const ge = edge(from, to, row.bound);
  return row.relation === "ge" ? [ge] : [ge, edge(to, from, -row.bound)];
}

/** Rows that are all difference bounds: true when they contradict each
 * other, false when they have a rational point. Undefined when some row is
 * not a difference bound, so the caller takes the exact simplex. */
export function differenceContradicts(
  rows: readonly PlacementRow[],
): boolean | undefined {
  const ids = new Map<string, number>();
  const index = (coordinate: string) => {
    if (!ids.has(coordinate)) ids.set(coordinate, ids.size + 1);
    return ids.get(coordinate)!;
  };
  const all: Edge[] = [];
  for (const row of rows) {
    if (!row.terms.length) {
      if (row.relation === "ge" ? row.bound > 0n : row.bound !== 0n)
        return true;
      continue;
    }
    const found = edges(row, index);
    if (!found) return undefined;
    all.push(...found);
  }
  return positiveCycle(ids.size + 1, all);
}

/** Longest paths from every vertex at once: a relaxation in round n means
 * a cycle of positive weight. Weights share one denominator, exactly. */
function positiveCycle(count: number, edges: readonly Edge[]): boolean {
  const scale = edges.reduce((s, e) => (s % e.scale ? s * e.scale : s), 1n);
  const weighted = edges.map((e) => ({
    ...e,
    weight: e.weight * (scale / e.scale),
  }));
  const distance = Array<bigint>(count).fill(0n);
  for (let round = 0; round < count; round++) {
    let changed = false;
    for (const { from, to, weight } of weighted) {
      const reach = distance[from]! + weight;
      if (reach > distance[to]!) {
        distance[to] = reach;
        changed = true;
      }
    }
    if (!changed) return false;
  }
  return true;
}
