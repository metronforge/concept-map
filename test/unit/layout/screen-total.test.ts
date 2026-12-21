import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { pairFact, routingFacts } from "../../../src/layout/route-facts.js";
import { inspectorPolicy } from "../../../src/layout/inspect-routes.js";
import {
  screenDrawing,
  routingPolicy,
} from "../../../src/layout/screen-drawing.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const map = ResolvedMapSchema.parse(fixture);
map.scenarios[0].repeatBadges = [];
const base = routingFacts(map, map);

function pairs(depths: number[], uncertainty = 0, names: string[] = []) {
  return {
    ...base,
    pairs: depths.map((depth, i) =>
      pairFact("contact", {
        a: "node:a",
        b: names[i] ?? `line:e${i}`,
        band: "defect",
        gap: -depth,
        uncertainty,
      }),
    ),
  };
}

test("seven small increases can lose on total depth even after one defect clears", () => {
  const before = pairs(Array(8).fill(0.2));
  const after = pairs(Array(7).fill(0.25));
  const result = screenDrawing(after, [after, before], routingPolicy);
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    { rule: "total", ids: after.pairs.map(({ id }) => id) },
  ]);
  expect(result.contacts).toEqual(after.pairs.map(({ contact }) => contact));
  expect(
    screenDrawing(pairs(Array(7).fill(0.24)), [before], routingPolicy).safe,
  ).toBe(true);
});

test("the total receives the tolerance and both measurement allowances just once", () => {
  const before = pairs([1, 1], 0.02);
  const screen = (depth: number, allowance = 0.03) =>
    screenDrawing(pairs([1.07, depth], allowance), [before], routingPolicy);
  expect(screen(1.07).safe).toBe(true);
  expect(screen(1.07, 0).safe).toBe(false);
  expect(screen(1.09).reasons[0].rule).toBe("total");
});

test("the total uses the original depths even when displayed gaps round down", () => {
  const before = pairs([0.2, 0.2]);
  const after = pairs([0.2501, 0.2501]);
  for (const pair of after.pairs) pair.contact.gap = -0.25;
  expect(screenDrawing(after, [before], routingPolicy).reasons).toEqual([
    { rule: "total", ids: after.pairs.map(({ id }) => id) },
  ]);
});

test("a clear gap cannot pay for overlaps, and the inspector gets the contributing ids", () => {
  const ids = ["line:ab", "step:ab"];
  const after = pairs([1.06, 1.06, -1], 0, ids);
  const before = pairs([1, 1, 0], 0, ids);
  const result = screenDrawing(after, [before], inspectorPolicy(map));
  expect(result.conflicts).toEqual(["ab"]);
  expect(result.reasons).toEqual([
    { rule: "total", ids: after.pairs.slice(0, 2).map(({ id }) => id) },
  ]);
});

test("total depth counts label-box overlaps and excludes a panel label's own arrow", () => {
  const draw = (x: number, move: number) => {
    const drawing = structuredClone(map);
    drawing.edges.ab.label = { text: "Go", at: [x, 48 - move] };
    drawing.edges.ab.badge = [35, 95 + move];
    return routingFacts(map, drawing, {
      measureLabel: () => ({ width: 20, height: 12 }),
    });
  };

  // The label and badge each sink 0.6 units into a box. Together they
  // exceed 0.1 em (1.05 units), even as the label retreats from its arrow.
  const over = screenDrawing(draw(32, 0.6), [draw(25, 0)], routingPolicy);
  expect(over.safe).toBe(false);
  expect(over.reasons).toEqual([
    {
      rule: "total",
      ids: ['contact["label:ab","node:a"]', 'contact["node:b","step:ab"]'],
    },
  ]);

  // Two increases of 0.4 fit, even as the label sinks into its own arrow.
  const within = screenDrawing(draw(25, 0.4), [draw(32, 0)], routingPolicy);
  expect(within.safe).toBe(true);
  expect(within.reasons).toEqual([
    { rule: "exempt", ids: ['contact["label:ab","line:ab"]'] },
  ]);
});

test("a chain of local badge decisions cannot drift away from the engine", () => {
  const badge = (y: number) => {
    const drawing = structuredClone(map);
    drawing.edges.ab.badge = [35, y];
    return routingFacts(map, drawing);
  };
  const engine = badge(45),
    next = badge(44.25),
    last = badge(43.5);
  expect([engine, next, last].map((f) => f.pairs[0].contact.gap)).toEqual([
    -0.286, -0.357, -0.429,
  ]);
  expect(screenDrawing(next, [engine], routingPolicy).safe).toBe(true);
  expect(screenDrawing(last, [next], routingPolicy).safe).toBe(true);
  expect(screenDrawing(last, [next, engine], routingPolicy).reasons).toEqual([
    { rule: "deeper", ids: [last.pairs[0].id] },
  ]);
});
