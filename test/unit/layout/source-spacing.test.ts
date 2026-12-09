import { expect, test } from "vitest";
import { spacingRows } from "../../../src/layout/difference/source-row.js";

// Independent oracle: the visible gap is the following leading edge minus
// the preceding trailing edge. Do not use statedRows or its normalizer.
test.each(["x", "y"] as const)(
  "spacing correspondence on %s uses every facing gap",
  (axis) => {
    const nodes = ["a", "b", "c", "d"];
    const sizes = [101n, 79n, 165n, 53n];
    const rows = spacingRows(
      { kind: "equalSpacing", axis, nodes, strength: "required" },
      (id) => sizes[nodes.indexOf(id)],
      1,
    );
    const minimum = axis === "y" ? 4096n : 2048n;
    for (const gaps of [
      [minimum, minimum, minimum],
      [minimum - 1n, minimum - 1n, minimum - 1n],
      [minimum, minimum, minimum + 1n],
      [minimum + 1n, minimum, minimum],
    ]) {
      const edges = [-300n];
      gaps.forEach((gap, i) => edges.push(edges[i] + sizes[i] + gap));
      const matched = rows.every((row) => {
        const left = row.terms.reduce(
          (s, [id, w]) => s + w * edges[nodes.indexOf(id)],
          0n,
        );
        return row.op === "eq" ? left === row.right : left <= row.right;
      });
      expect(matched).toBe(gaps.every((g) => g >= minimum && g === gaps[0]));
    }
  },
);
