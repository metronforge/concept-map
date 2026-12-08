// Frozen geometry is represented in half-ticks (1/128 diagram unit).
// Keep attachment-face hints separate from occupied-box separation.
export type Box = readonly [bigint, bigint, bigint, bigint];
type Axis = "x" | "y";
type Anchor = "start" | "centre" | "end";

export type GeometryHint =
  | {
      readonly kind: "relation";
      readonly node: string;
      readonly of: string;
      readonly side: "left" | "right" | "above" | "below";
      readonly gap: bigint;
      readonly exact: boolean;
    }
  | {
      readonly kind: "align";
      readonly nodes: readonly string[];
      readonly same: Axis;
      readonly anchor: Anchor;
    }
  | {
      readonly kind: "between";
      readonly node: string;
      readonly of: readonly [string, string];
      readonly at: readonly [bigint, bigint];
      readonly axes: readonly Axis[];
    }
  | {
      readonly kind: "equalSpacing";
      readonly nodes: readonly string[];
      readonly axis: Axis;
      readonly minimum: bigint;
    };

export function halfTick(value: number): bigint {
  const scaled = value * 128;
  if (!Number.isSafeInteger(scaled))
    throw new RangeError("Expected an exact, safely representable half-tick");
  return BigInt(scaled);
}

export function attachmentBox(box: readonly number[]): Box {
  if (box.length !== 4) throw new RangeError("Expected four box components");
  const [x, y, width, height] = box.map(halfTick);
  return [x, y, width, height];
}

export function anchor2(box: Box, axis: Axis, anchor: Anchor): bigint {
  const start = axis === "x" ? box[0] : box[1];
  const extent = axis === "x" ? box[2] : box[3];
  return (
    2n * start +
    (anchor === "start" ? 0n : anchor === "end" ? 2n * extent : extent)
  );
}

const magnitude = (value: bigint) => (value < 0n ? -value : value);

function faceGap(before: Box, after: Box, axis: Axis): bigint {
  return (anchor2(after, axis, "start") - anchor2(before, axis, "end")) / 2n;
}

export function separated(a: Box, b: Box, minimum: bigint): boolean {
  return (["x", "y"] as const).some(
    (axis) => faceGap(a, b, axis) >= minimum || faceGap(b, a, axis) >= minimum,
  );
}

export function sourceHolds(
  hint: GeometryHint,
  boxes: Readonly<Record<string, Box>>,
  mode: "exact" | "hand-drawing",
): boolean {
  const tolerance = mode === "hand-drawing" ? 1n : 0n;
  switch (hint.kind) {
    case "relation": {
      const axis = hint.side === "left" || hint.side === "right" ? "x" : "y";
      const before = hint.side === "left" || hint.side === "above";
      const [a, b] = before
        ? [boxes[hint.node], boxes[hint.of]]
        : [boxes[hint.of], boxes[hint.node]];
      const difference = faceGap(a, b, axis) - hint.gap;
      return hint.exact
        ? magnitude(difference) <= tolerance
        : difference >= -tolerance;
    }
    case "align": {
      const anchors = hint.nodes.map((id) =>
        anchor2(boxes[id], hint.same, hint.anchor),
      );
      // All pairs, not agreement with an arbitrary anchor.
      return anchors.every((a) =>
        anchors.every((b) => magnitude(a - b) <= 2n * tolerance),
      );
    }
    case "between": {
      const [k, n] = hint.at;
      return hint.axes.every((axis) => {
        const [a, b] = hint.of.map((id) => anchor2(boxes[id], axis, "centre"));
        const m = anchor2(boxes[hint.node], axis, "centre");
        return magnitude(n * m - ((n - k) * a + k * b)) <= 2n * n * tolerance;
      });
    }
    case "equalSpacing": {
      const gaps = hint.nodes
        .slice(1)
        .map((id, i) => faceGap(boxes[hint.nodes[i]], boxes[id], hint.axis));
      const total = gaps.reduce((a, b) => a + b, 0n);
      const count = BigInt(gaps.length);
      return gaps.every(
        (gap) =>
          gap >= hint.minimum - tolerance &&
          magnitude(gap * count - total) <= count * tolerance,
      );
    }
  }
}
