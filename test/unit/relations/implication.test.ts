import { expect, it } from "vitest";
import { trackImplication } from "../../../src/layout/relations/implication.js";
import { normalizeRelations } from "../../../src/layout/relations/normalize.js";

it("updates a cached implication path when later bounds strengthen it", () => {
  const graph = normalizeRelations({
    variables: ["a", "b", "c"].map((id) => ({ id, size: 0 })),
    anchors: [{ id: "origin", variable: "a", position: 0 }],
    relations: [],
  });
  const implies = trackImplication(graph);
  const ac = { from: 1, to: 3, weight: 192 };
  expect(implies(ac)).toBe(false);
  graph.edges.push({
    from: 1,
    to: 2,
    weight: 128,
    source: { kind: "relation", id: "ab", reverse: false },
  });
  expect(implies(ac)).toBe(false);
  graph.edges.push({
    from: 2,
    to: 3,
    weight: 64,
    source: { kind: "relation", id: "bc", reverse: false },
  });
  expect(implies(ac)).toBe(true);
  expect(implies({ ...ac, weight: 193 })).toBe(false);
});
