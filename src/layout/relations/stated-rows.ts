import type { StatedRelation } from "../problem.js";
import type { DifferenceRelation } from "../math/types.js";
import type { LinearRelation } from "../math/linear.js";
import { ticks } from "../math/stated-measurements.js";
export { ticks } from "../math/stated-measurements.js";
export type Axis = "x" | "y";
/** Where a row came from, so a certificate can name source hints. */
export interface RowOrigin {
  /** Source path of the hint, pin, group or lane the row comes from. */
  path: string;
  /** Proofs use only authored (required hints) and contractual rows. */
  tier: "authored" | "contractual" | "conditional";
  strength: "required" | "preferred";
  axis: Axis;
  role:
    | "relation"
    | "align"
    | "between"
    | "spacing"
    | "spacing-minimum"
    | "pin"
    | "same-rank"
    | "separation";
  /** Who stated the row: the author, the map structure or the engine. */
  origin: "authored" | "structural" | "engine";
}
/** One compiled row: a difference bound or an integer equality in ticks. */
export type StatedRow = { origin: RowOrigin } & (
  | { kind: "difference"; relation: DifferenceRelation }
  | { kind: "linear"; id: string; row: LinearRelation }
);

const index = (axis: Axis) => (axis === "x" ? 0 : 1);
const linear = (
  ids: readonly string[],
  weights: readonly number[],
  constant: number,
): { kind: "linear"; row: LinearRelation } => ({
  kind: "linear",
  row: {
    kind: "linear",
    terms: ids.map((variable, i) => ({ variable, coefficient: weights[i]! })),
    constant,
  },
});

type Size = (id: string, axis: Axis) => number;
type Add = (
  axis: Axis,
  role: RowOrigin["role"],
  item:
    | { kind: "difference"; relation: Omit<DifferenceRelation, "id"> }
    | { kind: "linear"; row: LinearRelation },
) => void;
type Of<K extends StatedRelation["kind"]> = Extract<
  StatedRelation,
  { kind: K }
>;

function relationRows(
  hint: Of<"relation">,
  add: Add,
  gapOf: (a: Axis) => number,
) {
  const axis: Axis = hint.side === "right" || hint.side === "left" ? "x" : "y";
  const after = hint.side === "right" || hint.side === "below";
  const [first, second] = after ? [hint.of, hint.node] : [hint.node, hint.of];
  add(axis, "relation", {
    kind: "difference",
    relation: {
      from: first,
      to: second,
      kind: hint.exact ? "equal" : "minimum",
      gap: hint.gap ?? gapOf(axis),
      size: first,
    },
  });
}

/** Anchors are doubled (2x + anchor offset) so a centre may sit half a tick
 * off. Every alignment is the difference x_id − x_base = ⌊offset / 2⌋ in
 * whole ticks, which the flow mode places: a centre is rounded down by at
 * most half a tick (ADR 0035, amendment on simpler presentation rules). */
function alignRows(hint: Of<"align">, add: Add, size: Size) {
  const axis = hint.same;
  const [base, ...rest] = hint.nodes;
  const end = hint.anchor === "end" ? 2 : 1;
  const anchor = (id: string) =>
    hint.anchor === "start" ? 0 : end * size(id, axis);
  for (const id of rest) {
    const gap = Math.floor((anchor(base) - anchor(id)) / 2) / 64;
    add(axis, "align", {
      kind: "difference",
      relation: { from: base, to: id, kind: "equal", gap },
    });
  }
}

/** n C_m - (n-k) C_a - k C_b = 0 with doubled centres C = 2x + s. Half a tick
 * of the node is n in this row: the slack the drawing check allows. */
function betweenRows(hint: Of<"between">, add: Add, size: Size) {
  const [k, n] = hint.at;
  const [a, b] = hint.of;
  for (const axis of hint.axes) {
    const item = linear(
      [hint.node, a, b],
      [2 * n, -2 * (n - k), -2 * k],
      (n - k) * size(a, axis) + k * size(b, axis) - n * size(hint.node, axis),
    );
    add(axis, "between", { ...item, row: { ...item.row, slack: n } });
  }
}

/** Equal facing gaps (x_b - x_a - s_a) = (x_c - x_b - s_b), each at least
 * the axis spacing. */
function spacingRows(
  hint: Of<"equalSpacing">,
  add: Add,
  size: Size,
  gap: number,
) {
  const { axis, nodes } = hint;
  nodes.slice(1).forEach((id, i) =>
    add(axis, "spacing-minimum", {
      kind: "difference",
      relation: {
        from: nodes[i],
        to: id,
        kind: "minimum",
        gap,
        size: nodes[i],
      },
    }),
  );
  for (let i = 0; i + 2 < nodes.length; i++) {
    const [a, b, c] = nodes.slice(i, i + 3);
    add(
      axis,
      "spacing",
      linear([a, b, c], [-1, 2, -1], size(a, axis) - size(b, axis)),
    );
  }
}

/** Compile one stated relation to exact rows on each axis it constrains.
 * Variables are leading edges named by node id; sizes are box sizes in
 * drawing units. A missing gap uses the axis spacing from gapOf.
 */
export function statedRows(
  hint: StatedRelation,
  sizes: ReadonlyMap<string, readonly [number, number]>,
  gapOf: (axis: Axis) => number,
): StatedRow[] {
  const size: Size = (id, axis) => {
    const box = sizes.get(id);
    if (!box) throw new Error(`No measured size for ${id}`);
    return ticks(box[index(axis)]);
  };
  const rows: StatedRow[] = [];
  const add: Add = (axis, role, item) => {
    const origin: RowOrigin = {
      path: hint.path,
      strength: hint.strength,
      tier: hint.strength === "required" ? "authored" : "conditional",
      axis,
      role,
      origin: "authored",
    };
    rows.push(
      item.kind === "difference"
        ? {
            kind: "difference",
            origin,
            relation: { ...item.relation, id: `${hint.path}#${rows.length}` },
          }
        : { ...item, id: `${hint.path}#${rows.length}`, origin },
    );
  };
  if (hint.kind === "relation") relationRows(hint, add, gapOf);
  else if (hint.kind === "align") alignRows(hint, add, size);
  else if (hint.kind === "between") betweenRows(hint, add, size);
  else spacingRows(hint, add, size, gapOf(hint.axis));
  return rows;
}
