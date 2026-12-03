import type { StatedRelation } from "../problem.js";
import type { DifferenceRelation } from "./types.js";
import type { LinearRelation } from "./linear.js";
import { ticks } from "./stated-measurements.js";
export { ticks } from "./stated-measurements.js";
export type Axis = "x" | "y";
/** Where a row came from, so a certificate can name source hints. */
export interface RowOrigin {
  /** Source path of the hint, pin, group or lane the row comes from. */
  path: string;
  /** authored: required hints; contractual: required structure;
   * conditional: engine choices and preferred hints, never in a proof. */
  tier: "authored" | "contractual" | "conditional";
  /** Strength of the source hint. */
  strength: "required" | "preferred";
  /** The axis the row constrains. */
  axis: Axis;
  /** What the row expresses. */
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
  terms: [string, number][],
  constant: number,
): { kind: "linear"; row: LinearRelation } => ({
  kind: "linear",
  row: {
    kind: "linear",
    terms: terms.map(([variable, coefficient]) => ({ variable, coefficient })),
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

/** Doubled anchors keep half-tick centres exact: 2x + anchor offset. */
function alignRows(hint: Of<"align">, add: Add, size: Size) {
  const axis = hint.same;
  const [base, ...rest] = hint.nodes;
  const anchor = (id: string) =>
    hint.anchor === "start"
      ? 0
      : hint.anchor === "end"
        ? 2 * size(id, axis)
        : size(id, axis);
  for (const id of rest)
    add(
      axis,
      "align",
      linear(
        [
          [id, 2],
          [base, -2],
        ],
        anchor(base) - anchor(id),
      ),
    );
}

/** n C_m - (n-k) C_a - k C_b = 0 with doubled centres C = 2x + s. */
function betweenRows(hint: Of<"between">, add: Add, size: Size) {
  const [k, n] = hint.at;
  const [a, b] = hint.of;
  for (const axis of hint.axes)
    add(
      axis,
      "between",
      linear(
        [
          [hint.node, 2 * n],
          [a, -2 * (n - k)],
          [b, -2 * k],
        ],
        (n - k) * size(a, axis) + k * size(b, axis) - n * size(hint.node, axis),
      ),
    );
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
      linear(
        [
          [a, -1],
          [b, 2],
          [c, -1],
        ],
        size(a, axis) - size(b, axis),
      ),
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
