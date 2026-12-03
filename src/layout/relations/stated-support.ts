import type { MixedFarkasWitness } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { normalizeRelations } from "./normalize.js";
import type { AxisModel } from "./stated-model.js";
import { ORIGIN } from "./stated-model.js";
import type { CertificateRow } from "./stated-types.js";

const text = (r: Rational) => `${r.numerator}/${r.denominator}`;
export type SupportRow = CertificateRow;

/** Map a Farkas witness back to its rows: bounds follow the normalized edges,
 * equalities follow the source equality rows, then the caller's rows. */
export function supportOf(
  model: AxisModel,
  proof: MixedFarkasWitness,
): SupportRow[] {
  const graph = normalizeRelations(model.system);
  const equalIds = new Set(
    model.system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const sourceRows = graph.edges.filter(
    (e) =>
      !e.source.reverse &&
      (e.source.kind === "anchor" || equalIds.has(e.source.id)),
  );
  const named = (id: string, kind: CertificateRow["kind"], w: Rational) => ({
    ...model.relationOrigins.get(id)!,
    id,
    kind,
    weight: text(w),
  });
  const rows: SupportRow[] = [];
  proof.bounds.forEach((w, k) => {
    if (w.numerator === 0n) return;
    const { id, reverse } = graph.edges[k].source;
    rows.push({ ...named(id, "bound", w), ...(reverse ? { reverse } : {}) });
  });
  proof.equalities.forEach((w, k) => {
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
