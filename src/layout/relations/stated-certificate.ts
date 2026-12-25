import {
  declaredLaneCertificate,
  weakLaneCertificate,
} from "./stated-certificate-lanes.js";
import type { StatedRelation } from "../problem.js";
import { checkMeasurements } from "../math/stated-measurements.js";
import type { RowOrigin } from "./stated-rows.js";
import type { LinearRelation } from "../math/linear.js";
import { normalizeRelations } from "../math/normalize.js";
import { checkMixedContradiction } from "../math/check-mixed-contradiction.js";
import { ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import { statedRows } from "./stated-rows.js";
import type { Axis } from "./stated-rows.js";
import { axisModel } from "./stated-model.js";
import type {
  CertificateRow,
  StatedCertificate,
  StatedInput,
} from "./stated-types.js";
import { STATED_MODEL, rankAxisOf } from "./stated-types.js";
import { proofSource, sameProofSource } from "./stated-proof-source.js";

/** Canonical exact weights: an integer numerator and a positive denominator,
 * both without leading zeros, for example "-3/2" or "0/1". */
const WEIGHT = /^(-?(?:0|[1-9]\d*))\/([1-9]\d*)$/;
function weight(text: string): Rational | null {
  const match = WEIGHT.exec(text);
  return match ? ratio(BigInt(match[1]), BigInt(match[2])) : null;
}

const certificateKeys = new Set<string>([
  "model",
  "axis",
  "source",
  "sizes",
  "rows",
] satisfies (keyof StatedCertificate)[]);
const rowKeys = new Set<string>([
  "id",
  "path",
  "role",
  "origin",
  "tier",
  "strength",
  "axis",
  "kind",
  "reverse",
  "weight",
] satisfies (keyof CertificateRow)[]);
const isText = (value: unknown): value is string => typeof value === "string";
/** Untrusted certificate data: check its shape before any arithmetic, so a
 * malformed or tampered claim is rejected rather than thrown. */
function wellFormed(certificate: unknown): certificate is StatedCertificate {
  if (typeof certificate !== "object" || certificate === null) return false;
  const c = certificate as Record<string, unknown>;
  if (!Object.keys(c).every((k) => certificateKeys.has(k))) return false;
  if (!isText(c.model) || (c.axis !== "x" && c.axis !== "y")) return false;
  if (typeof c.source !== "object" || c.source === null) return false;
  if (typeof c.sizes !== "object" || c.sizes === null) return false;
  if (!Array.isArray(c.rows) || !c.rows.length) return false;
  const ids = new Set<string>();
  return c.rows.every((row: unknown) => {
    if (typeof row !== "object" || row === null) return false;
    const r = row as Record<string, unknown>;
    const fields = [r.id, r.path, r.role, r.origin, r.tier, r.strength];
    const key = `${String(r.kind)}:${String(r.id)}:${String(r.reverse)}`;
    const fresh = !ids.has(key);
    ids.add(key);
    return (
      fresh &&
      Object.keys(r).every((k) => rowKeys.has(k)) &&
      fields.every(isText) &&
      (r.kind === "bound" || r.kind === "equality") &&
      (r.reverse === undefined || r.reverse === true) &&
      r.axis === c.axis &&
      isText(r.weight) &&
      WEIGHT.test(r.weight)
    );
  });
}

function rebuild(
  input: StatedInput,
  accepted: readonly StatedRelation[],
  axis: Axis,
  weak: boolean,
) {
  const sizes = new Map(
    Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
  );
  const gapOf = (a: Axis) =>
    a === rankAxisOf(input) ? input.rankGap : input.crossGap;
  const model = axisModel({
    input: { ...input, lanes: weak ? [] : input.lanes },
    boxes: input.boxes,
    axis,
    authored: accepted.flatMap((h) => statedRows(h, sizes, gapOf)),
    released: new Set(),
    deferred: new Set(),
    engine: false,
  });
  if (weak && typeof model !== "string")
    declaredLaneCertificate(model, input, axis);
  return model;
}

/** Source equality rows (anchors and equalities) as the solver orders them. */
function sourceRows(
  graph: ReturnType<typeof normalizeRelations>,
  equal: Set<string>,
) {
  return graph.edges.filter(
    (e) =>
      !e.source.reverse &&
      (e.source.kind === "anchor" || equal.has(e.source.id)),
  );
}

function asLinear(
  graph: ReturnType<typeof normalizeRelations>,
  e: ReturnType<typeof normalizeRelations>["edges"][number],
): LinearRelation {
  const term = (v: number, coefficient: number) =>
    v ? [{ variable: graph.variables[v - 1], coefficient }] : [];
  return {
    kind: "linear",
    terms: [...term(e.to, 1), ...term(e.from, -1)],
    constant: e.weight,
  };
}

function rowIndex(
  graph: ReturnType<typeof normalizeRelations>,
  rowIds: string[],
  row: CertificateRow,
): number {
  return row.kind === "bound"
    ? graph.edges.findIndex(
        (e) =>
          e.source.id === row.id && e.source.reverse === (row.reverse === true),
      )
    : rowIds.indexOf(row.id);
}

function sameOrigin(origin: RowOrigin | undefined, row: RowOrigin): boolean {
  return (
    origin !== undefined &&
    origin.tier !== "conditional" &&
    (["path", "strength", "tier", "role", "origin", "axis"] as const).every(
      (key) => origin[key] === row[key],
    )
  );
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
  if (!wellFormed(certificate)) return false;
  if (
    certificate.model !== STATED_MODEL ||
    !sameProofSource(certificate.source, proofSource(input, accepted)) ||
    !checkMeasurements(input.boxes, certificate.sizes)
  )
    return false;
  const weak = certificate.rows.some(weakLaneCertificate);
  if (weak && input.proposalReorderedLanes) return false;
  const model = rebuild(input, accepted, certificate.axis, weak);
  if (typeof model === "string") return false;
  const graph = normalizeRelations(model.system);
  const equal = new Set(
    model.system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const source = sourceRows(graph, equal);
  const rowIds = [...source.map((e) => e.source.id), ...model.rowIds];
  const bounds = graph.edges.map(() => zero);
  const equalities = rowIds.map(() => zero);
  for (const row of certificate.rows) {
    const w = weight(row.weight);
    const origin =
      model.relationOrigins.get(row.id) ??
      model.rowOrigins[model.rowIds.indexOf(row.id)];
    const k = rowIndex(graph, rowIds, row);
    const target = row.kind === "bound" ? bounds : equalities;
    if (!w || !sameOrigin(origin, row) || k < 0 || target[k] !== zero)
      return false;
    target[k] = w;
  }
  const rows = [...source.map((e) => asLinear(graph, e)), ...model.rows];
  return checkMixedContradiction(graph, rows, { bounds, equalities });
}
