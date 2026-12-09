import type { SourceMap } from "../../schema.js";

export type Hint = NonNullable<SourceMap["layout"]>["hints"][number];
export type Axis = 0 | 1;
export type Row = Readonly<{
  axis: Axis;
  role: string;
  op: "eq" | "le";
  right: bigint;
  terms: readonly (readonly [id: string, coefficient: bigint])[];
}>;
export type Size = (id: string, axis: Axis) => bigint;

export function intermediate(
  hint: Extract<Hint, { kind: "between" }>,
  size: Size,
): Row[] {
  const k = BigInt(hint.at[0]);
  const n = BigInt(hint.at[1]);
  const [first, last] = hint.of;
  return hint.axes.map((name) => {
    const axis = name === "x" ? 0 : 1;
    return {
      axis,
      role: "between",
      op: "eq",
      right:
        (n - k) * size(first, axis) +
        k * size(last, axis) -
        n * size(hint.node, axis),
      terms: [
        [hint.node, 2n * n],
        [first, -2n * (n - k)],
        [last, -2n * k],
      ],
    };
  });
}

/** In original leading-edge ticks, facing gap i is x[i+1]-x[i]-size[i].
 * The source requires every gap to reach the axis minimum and adjacent
 * gaps to agree, including the last pair in a chain. */
export function spacingRows(
  hint: Extract<Hint, { kind: "equalSpacing" }>,
  size: Size,
  rank: Axis,
): Row[] {
  const axis = hint.axis === "x" ? 0 : 1;
  const minimum = axis === rank ? 4096n : 2048n;
  const { nodes } = hint;
  const minima: Row[] = nodes.slice(1).map((next, i) => ({
    axis,
    role: "spacing-minimum",
    op: "le",
    right: -size(nodes[i], axis) - minimum,
    terms: [
      [nodes[i], 1n],
      [next, -1n],
    ],
  }));
  const equalities: Row[] = nodes.slice(2).map((last, i) => ({
    axis,
    role: "spacing",
    op: "eq",
    right: size(nodes[i], axis) - size(nodes[i + 1], axis),
    terms: [
      [nodes[i], -1n],
      [nodes[i + 1], 2n],
      [last, -1n],
    ],
  }));
  return minima.concat(equalities);
}
