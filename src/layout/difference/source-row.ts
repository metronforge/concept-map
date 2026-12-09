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
