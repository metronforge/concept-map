import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { calloutAnchors } from "../../../src/layout/node-attachments.js";
import { renderSvg } from "../../../src/render/svg.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Independent oracle: the k-th marker on a node sits 20 units right of the
// previous one, starting 4 units inside the top-left corner.
const expected = (box: number[], k: number) => [
  box[0]! + 4 + 20 * k,
  box[1]! + 4,
];

const targets = fc.array(fc.constantFrom("a", "b"), {
  minLength: 1,
  maxLength: 6,
});

function mapWith(first: string[]) {
  return ResolvedMapSchema.parse({
    ...fixture,
    viewBox: [0, 0, 400, 200],
    lanes: {},
    frames: {},
    concepts: [],
    conceptScenario: undefined,
    nodes: {
      a: { label: "A", layer: "client", box: [10, 20, 160, 40] },
      b: { label: "B", layer: "server", box: [200, 100, 60, 30] },
    },
    edges: {
      ab: { from: "a", to: "b", path: "M170 40H200", badge: [185, 40] },
    },
    callouts: Object.fromEntries(
      first.map((node, i) => [String(i + 1), [node, "a"]]),
    ),
  });
}

function circles(svg: string) {
  const group = svg.slice(svg.indexOf("data-map-callouts"));
  return [
    ...group.matchAll(
      /data-callout="(\d+)"><circle cx="([-\d.]+)" cy="([-\d.]+)"/g,
    ),
  ].map(([, number, x, y]) => [number, Number(x), Number(y)] as const);
}

test("callouts that share a first target form a row in the player and the checker", () => {
  fc.assert(
    fc.property(targets, (first) => {
      const map = mapWith(first);
      const seen = new Map<string, number>();
      const oracle = first.map((node) => {
        const k = seen.get(node) ?? 0;
        seen.set(node, k + 1);
        return expected(map.nodes[node]!.box, k);
      });
      const boxes = Object.fromEntries(
        Object.entries(map.nodes).map(([id, n]) => [id, n.box]),
      );
      expect(calloutAnchors(map, 10.5, boxes).map((c) => c.at)).toEqual(oracle);
      expect(circles(renderSvg(map)).map(([, x, y]) => [x, y])).toEqual(oracle);
      const keys = oracle.map(([x, y]) => `${x},${y}`);
      expect(new Set(keys).size).toBe(keys.length);
    }),
  );
});

test("the checker's row scales with the text size", () => {
  const map = mapWith(["a", "a"]);
  const boxes = { a: map.nodes.a!.box, b: map.nodes.b!.box };
  expect(calloutAnchors(map, 21, boxes).map((c) => c.at)).toEqual([
    [10 + 8, 20 + 8],
    [10 + 8 + 40, 20 + 8],
  ]);
});
