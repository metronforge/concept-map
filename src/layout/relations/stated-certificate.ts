import type { StatedRelation } from "../problem.js";
import type { LinearRelation } from "./linear.js";
import { normalizeRelations } from "./normalize.js";
import { checkMixedContradiction } from "./check-mixed-contradiction.js";
import { ratio, zero } from "./rational.js";
import type { Rational } from "./rational.js";
import { statedRows } from "./stated-rows.js";
import type { Axis } from "./stated-rows.js";
import { axisModel } from "./stated-model.js";
import type { StatedCertificate, StatedInput } from "./stated-types.js";
import { STATED_MODEL, rankAxisOf } from "./stated-types.js";

function weight(text: string): Rational | null {
  const match = /^(-?\d+)\/(\d+)$/.exec(text);
  return match && match[2] !== "0"
    ? ratio(BigInt(match[1]), BigInt(match[2]))
    : null;
}

/** Check a contradiction certificate against rows rebuilt from the source
 * hints, pins, same-rank groups and lanes, without engine rows and without
 * the solver: names must match their rows and the weighted rows must sum to
 * an impossible inequality. */
export function checkStatedCertificate(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  certificate: StatedCertificate,
): boolean {
  if (certificate.model !== STATED_MODEL) return false;
  const axis = certificate.axis;
  const sizes = new Map(
    Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
  );
  const gapOf = (a: Axis) =>
    a === rankAxisOf(input) ? input.rankGap : input.crossGap;
  const model = axisModel({
    input,
    boxes: input.boxes,
    axis,
    authored: accepted.flatMap((h) => statedRows(h, sizes, gapOf)),
    released: new Set(),
    deferred: new Set(),
    engine: false,
  });
  if (typeof model === "string") return false;
  const graph = normalizeRelations(model.system);
  const equalIds = new Set(
    model.system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const sourceIds = graph.edges
    .filter(
      (e) =>
        !e.source.reverse &&
        (e.source.kind === "anchor" || equalIds.has(e.source.id)),
    )
    .map((e) => e.source.id);
  const rowIds = [...sourceIds, ...model.rowIds];
  const bounds = graph.edges.map(() => zero);
  const equalities = rowIds.map(() => zero);
  for (const row of certificate.rows) {
    const w = weight(row.weight);
    const origin =
      model.relationOrigins.get(row.id) ??
      model.rowOrigins[model.rowIds.indexOf(row.id)];
    if (
      !w ||
      !origin ||
      origin.path !== row.path ||
      origin.role !== row.role ||
      origin.origin !== row.origin ||
      row.axis !== axis
    )
      return false;
    const k =
      row.kind === "bound"
        ? graph.edges.findIndex(
            (e) =>
              e.source.id === row.id &&
              e.source.reverse === (row.reverse === true),
          )
        : rowIds.indexOf(row.id);
    const target = row.kind === "bound" ? bounds : equalities;
    if (k < 0 || target[k] !== zero) return false;
    target[k] = w;
  }
  const rows: LinearRelation[] = [
    ...graph.edges
      .filter((e) => sourceIds.includes(e.source.id) && !e.source.reverse)
      .map((e): LinearRelation => ({
        kind: "linear",
        terms: [
          ...(e.to
            ? [{ variable: graph.variables[e.to - 1], coefficient: 1 }]
            : []),
          ...(e.from
            ? [{ variable: graph.variables[e.from - 1], coefficient: -1 }]
            : []),
        ],
        constant: e.weight,
      })),
    ...model.rows,
  ];
  return checkMixedContradiction(graph, rows, { bounds, equalities });
}
