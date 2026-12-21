import type { MixedFarkasWitness } from "../math/mixed-rows.js";
import type { Rational } from "../math/rational.js";
import { normalizeRelations } from "../math/normalize.js";
import { sourceEqualityEdges } from "../math/mixed-input.js";
import type { AxisModel } from "./stated-model.js";
import { ORIGIN } from "./stated-model.js";
import type { CertificateRow } from "./stated-types.js";

const text = (r: Rational) => `${r.numerator}/${r.denominator}`;
export type SupportRow = CertificateRow;

/** Map a Farkas witness or grid equality weights back to its source rows.
 * Bounds follow the normalized edges,
 * equalities follow the source equality rows, then the caller's rows. */
export function supportOf(
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
): SupportRow[] {
  const weights = Array.isArray(proof)
    ? { bounds: [], equalities: proof }
    : proof;
  const graph = normalizeRelations(model.system);
  const sourceRows = sourceEqualityEdges(model.system, graph);
  const named = (id: string, kind: CertificateRow["kind"], w: Rational) => ({
    ...model.relationOrigins.get(id)!,
    id,
    kind,
    weight: text(w),
  });
  const rows: SupportRow[] = [];
  weights.bounds.forEach((w, k) => {
    if (w.numerator === 0n) return;
    const { id, reverse } = graph.edges[k].source;
    rows.push({ ...named(id, "bound", w), ...(reverse ? { reverse } : {}) });
  });
  weights.equalities.forEach((w, k) => {
    if (w.numerator === 0n) return;
    const row = k - sourceRows.length;
    rows.push(
      row < 0
        ? named(sourceRows[k].source.id, "equality", w)
        : {
            ...model.rowOrigins[row],
            id: model.rowIds[row],
            kind: "equality",
            weight: text(w),
          },
    );
  });
  return rows.filter((row) => row.id !== ORIGIN);
}

/** Restore the original lane and hint gaps before leaving a separation
 * to the other axis. Only the extra space in the engine model can yield. */
export function deferChoices(
  support: readonly SupportRow[],
  deferred: Set<string>,
  deferrable: boolean,
): boolean {
  const padding = support.filter(
    (r) =>
      r.origin === "engine" &&
      (r.id.startsWith("lane:") || r.id.startsWith("gap:")),
  );
  const rows = padding.length
    ? padding
    : deferrable
      ? support.filter((r) => r.id.startsWith("separation:"))
      : [];
  const before = deferred.size;
  for (const row of rows) deferred.add(row.id);
  return deferred.size > before;
}
