import type { StatedRelation } from "../problem.js";
import type { RelationSystem, DifferenceRelation } from "./types.js";
import type { LinearRelation } from "./linear.js";
import type { MixedFarkasWitness } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { normalizeRelations } from "./normalize.js";
import { solveMixedGridSystem } from "./mixed-grid-system.js";
import { statedRows } from "./stated-rows.js";
import type { Axis, RowOrigin, StatedRow } from "./stated-rows.js";

type Box = readonly [number, number, number, number];
/** Exact model the certificates speak about. */
export const STATED_MODEL = "concept-map/stated-relations/grid-1-64/v1";

export interface StatedInput {
  boxes: Readonly<Record<string, Box>>;
  direction: "down" | "right";
  /** Lanes in cross-axis order with their member nodes and engine padding. */
  lanes: readonly {
    id: string;
    nodes: readonly string[];
    lead: number;
    trail: number;
  }[];
  /** Required pins: box centres that must not move. */
  pins: readonly {
    node: string;
    at: readonly [number, number];
    path: string;
  }[];
  /** Accepted same-rank groups: leading edges stay equal on the rank axis. */
  sameRank: readonly { nodes: readonly string[]; path: string }[];
  rankGap: number;
  crossGap: number;
  maxRows?: number;
  maxNodes?: number;
}

/** One weighted row of a checked Farkas certificate, in source terms. */
export interface CertificateRow extends RowOrigin {
  kind: "bound" | "equality";
  /** Exact weight as "numerator/denominator". */
  weight: string;
}
export interface StatedCertificate {
  model: string;
  axis: Axis;
  rows: CertificateRow[];
}
export type StatedOutcome =
  | { status: "placed"; boxes: Record<string, Box> }
  | { status: "contradiction"; certificate: StatedCertificate; paths: string[] }
  | { status: "branch"; axis: Axis; paths: string[] }
  | { status: "undecided"; axis: Axis; reason: string };

const ORIGIN = "@origin";
const onGrid = (value: number) => Number.isSafeInteger(value * 64);
const toGrid = (value: number) => Math.round(value * 64) / 64;
const floorGrid = (value: number) => Math.floor(value * 64) / 64;
const index = (axis: Axis) => (axis === "x" ? 0 : 1);
const text = (r: Rational) => `${r.numerator}/${r.denominator}`;

interface AxisModel {
  system: RelationSystem;
  rows: LinearRelation[];
  relationOrigins: Map<string, RowOrigin>;
  rowOrigins: RowOrigin[];
}

function axisModel(
  input: StatedInput,
  boxes: Readonly<Record<string, Box>>,
  axis: Axis,
  authored: StatedRow[],
  released: ReadonlySet<string>,
  engine = true,
  deferred: ReadonlySet<string> = new Set(),
): AxisModel | string {
  const i = index(axis);
  const other = 1 - i;
  const ids = Object.keys(boxes);
  const rankAxis: Axis = input.direction === "right" ? "x" : "y";
  const relationOrigins = new Map<string, RowOrigin>();
  const relations: DifferenceRelation[] = [];
  const anchors: RelationSystem["anchors"] = [
    { id: ORIGIN, variable: ORIGIN, position: 0 },
  ];
  const rows: LinearRelation[] = [];
  const rowOrigins: RowOrigin[] = [];
  const origin = (
    path: string,
    role: RowOrigin["role"],
    kind: RowOrigin["origin"],
  ): RowOrigin => ({ path, axis, role, origin: kind });
  for (const row of authored) {
    if (row.origin.axis !== axis) continue;
    if (row.kind === "difference") {
      relations.push(row.relation);
      relationOrigins.set(row.relation.id, row.origin);
    } else {
      rows.push(row.row);
      rowOrigins.push(row.origin);
    }
  }
  for (const pin of input.pins) {
    const edge = pin.at[i] - boxes[pin.node][i + 2] / 2;
    if (!onGrid(edge)) return `required pin ${pin.path} is off the 1/64 grid`;
    const id = `${pin.path}#${axis}`;
    anchors.push({ id, variable: pin.node, position: edge });
    relationOrigins.set(id, origin(pin.path, "pin", "structural"));
  }
  if (axis === rankAxis)
    for (const group of input.sameRank)
      group.nodes.slice(1).forEach((node, k) => {
        const id = `${group.path}#${k}`;
        relations.push({
          id,
          from: group.nodes[0],
          to: node,
          kind: "equal",
          gap: 0,
        });
        relationOrigins.set(id, origin(group.path, "same-rank", "structural"));
      });
  if (axis !== rankAxis)
    input.lanes.forEach((lane, l) =>
      input.lanes.slice(l + 1).forEach((next) => {
        for (const u of lane.nodes)
          for (const v of next.nodes) {
            const id = `lane:${lane.id}:${u}:${next.id}:${v}`;
            relations.push({
              id,
              from: u,
              to: v,
              kind: "minimum",
              gap: Math.ceil((lane.trail + next.lead) * 64) / 64,
              size: u,
            });
            relationOrigins.set(
              id,
              origin(`lanes.${next.id}`, "separation", "structural"),
            );
          }
      }),
    );
  // Engine order of boxes that overlap across this axis, never tighter than drawn.
  const gap = axis === rankAxis ? input.rankGap : input.crossGap;
  for (const [n, u] of engine ? ids.entries() : [])
    for (const v of ids.slice(n + 1)) {
      const [a, b] = [boxes[u], boxes[v]];
      if (!(
        a[other] < b[other] + b[other + 2] && b[other] < a[other] + a[other + 2]
      ))
        continue;
      const [first, second] = a[i] <= b[i] ? [u, v] : [v, u];
      const drawn = boxes[second][i] - boxes[first][i] - boxes[first][i + 2];
      const id = `separation:${first}:${second}`;
      if (deferred.has(id)) continue;
      relations.push({
        id,
        from: first,
        to: second,
        kind: "minimum",
        gap: Math.max(0, Math.min(gap, floorGrid(drawn))),
        size: first,
      });
      relationOrigins.set(
        id,
        origin(`nodes.${second}`, "separation", "engine"),
      );
    }
  const pinned = new Set(input.pins.map((p) => p.node));
  for (const id of engine ? ids : []) {
    if (released.has(id) || pinned.has(id)) continue;
    const anchor = `engine:${id}`;
    anchors.push({ id: anchor, variable: id, position: toGrid(boxes[id][i]) });
    relationOrigins.set(anchor, origin(`nodes.${id}`, "separation", "engine"));
  }
  return {
    system: {
      variables: [
        { id: ORIGIN, size: 0 },
        ...ids.map((id) => ({ id, size: boxes[id][i + 2] })),
      ],
      anchors,
      relations,
    },
    rows,
    relationOrigins,
    rowOrigins,
  };
}

/** Map a Farkas witness back to its rows: bounds follow the normalized edges,
 * equalities follow the source equality rows, then the caller's rows. */
function supportOf(model: AxisModel, proof: MixedFarkasWitness) {
  const graph = normalizeRelations(model.system);
  const equalIds = new Set(
    model.system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const sourceRows = graph.edges.filter(
    (e) =>
      !e.source.reverse &&
      (e.source.kind === "anchor" || equalIds.has(e.source.id)),
  );
  const rows: (CertificateRow & { id: string })[] = [];
  proof.bounds.forEach((w, k) => {
    if (w.numerator === 0n) return;
    const id = graph.edges[k].source.id;
    rows.push({
      ...model.relationOrigins.get(id)!,
      id,
      kind: "bound",
      weight: text(w),
    });
  });
  proof.equalities.forEach((w, k) => {
    if (w.numerator === 0n) return;
    if (k < sourceRows.length) {
      const id = sourceRows[k].source.id;
      rows.push({
        ...model.relationOrigins.get(id)!,
        id,
        kind: "equality",
        weight: text(w),
      });
    } else
      rows.push({
        ...model.rowOrigins[k - sourceRows.length],
        id: `row:${k - sourceRows.length}`,
        kind: "equality",
        weight: text(w),
      });
  });
  return rows.filter((row) => row.id !== ORIGIN);
}

type AxisOutcome =
  | { status: "placed"; positions: Map<string, number> }
  | Exclude<StatedOutcome, { status: "placed" }>;

/** Release engine anchors named by each certificate until the system is
 * feasible; a certificate without engine rows is a contradiction of the map. */
function solveAxis(
  input: StatedInput,
  boxes: Readonly<Record<string, Box>>,
  axis: Axis,
  authored: StatedRow[],
  subjects: readonly string[],
  deferrable: boolean,
): AxisOutcome {
  const solve = (model: AxisModel) =>
    solveMixedGridSystem(
      model.system,
      model.rows,
      input.maxRows ?? 20_000,
      input.maxNodes ?? 2_000,
    );
  const undecided = (reason: string): AxisOutcome => ({
    status: "undecided",
    axis,
    reason,
  });
  // Nodes a hint positions relative to others move first.
  const priority = (id: string) => {
    const k = subjects.indexOf(id);
    return k < 0 ? subjects.length : k;
  };
  const released = new Set<string>();
  const deferred = new Set<string>();
  for (;;) {
    const model = axisModel(
      input,
      boxes,
      axis,
      authored,
      released,
      true,
      deferred,
    );
    if (typeof model === "string") return undecided(model);
    const result = solve(model);
    if (!result) {
      // No certificate names a culprit: free the next subject and retry, as a
      // fraction between fixed boxes may have a grid point once one moves.
      const next = subjects.find(
        (id) => !released.has(id) && !input.pins.some((p) => p.node === id),
      );
      if (next === undefined)
        return undecided("no checked grid placement found");
      released.add(next);
      continue;
    }
    if (result.status !== "contradictory") {
      const point =
        result.status === "determined" ? result.point : result.values[0];
      const positions = new Map<string, number>();
      model.system.variables.forEach(({ id }, k) => {
        if (id === ORIGIN || !released.has(id)) return;
        positions.set(
          id,
          Number(point[k].numerator) / Number(point[k].denominator) / 64,
        );
      });
      return { status: "placed", positions };
    }
    const anchors = supportOf(model, result.proof)
      .filter((r) => r.id.startsWith("engine:"))
      .map((r) => r.id.slice("engine:".length))
      .sort((a, b) => priority(a) - priority(b));
    if (anchors.length) {
      released.add(anchors[0]);
      continue;
    }
    // On the first axis, boxes the engine kept apart here may separate on
    // the other axis instead, which is solved next from the moved boxes.
    const separations = supportOf(model, result.proof).filter((r) =>
      r.id.startsWith("separation:"),
    );
    if (deferrable && separations.length) {
      for (const r of separations) deferred.add(r.id);
      continue;
    }
    // Without engine rows: a remaining contradiction belongs to the map.
    const pure = axisModel(input, boxes, axis, authored, released, false);
    if (typeof pure === "string") return undecided(pure);
    const exact = solve(pure);
    if (exact?.status !== "contradictory")
      return {
        status: "branch",
        axis,
        paths: [...new Set(supportOf(model, result.proof).map((r) => r.path))],
      };
    const support = supportOf(pure, exact.proof);
    return {
      status: "contradiction",
      paths: [...new Set(support.map((r) => r.path))],
      certificate: {
        model: STATED_MODEL,
        axis,
        rows: support.map(({ id: _id, ...row }) => row),
      },
    };
  }
}

/** Place the accepted relations, rank axis first so cross separations see
 * the moved ranks. Unmoved boxes keep their exact engine coordinates. */
export function placeStated(
  input: StatedInput,
  accepted: readonly StatedRelation[],
): StatedOutcome {
  const sizes = new Map(
    Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
  );
  const rankAxis: Axis = input.direction === "right" ? "x" : "y";
  const gapOf = (axis: Axis) =>
    axis === rankAxis ? input.rankGap : input.crossGap;
  const authored = accepted.flatMap((hint) => statedRows(hint, sizes, gapOf));
  const subjects = accepted.flatMap((hint) =>
    hint.kind === "relation" || hint.kind === "between"
      ? [hint.node]
      : hint.nodes.slice(1),
  );
  const other: Axis = rankAxis === "x" ? "y" : "x";
  let last: StatedOutcome | undefined;
  for (const order of [
    [rankAxis, other],
    [other, rankAxis],
  ] as const) {
    let boxes: Record<string, Box> = { ...input.boxes };
    let failed: StatedOutcome | undefined;
    for (const [k, axis] of order.entries()) {
      const outcome = solveAxis(
        input,
        boxes,
        axis,
        authored,
        subjects,
        k === 0,
      );
      if (outcome.status !== "placed") {
        failed = outcome;
        break;
      }
      const i = index(axis);
      boxes = Object.fromEntries(
        Object.entries(boxes).map(([id, box]) => {
          const at = outcome.positions.get(id);
          if (at === undefined) return [id, box];
          const next = [...box] as [number, number, number, number];
          next[i] = at;
          return [id, next];
        }),
      );
    }
    if (!failed) return { status: "placed", boxes };
    // A contradiction of the map does not depend on the order of the axes.
    if (failed.status === "contradiction") return failed;
    last ??= failed;
  }
  return last!;
}
