import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { inspectorPolicy } from "../../../src/layout/inspect-routes.js";
import { pairId, routingFacts } from "../../../src/layout/route-facts.js";
import {
  routingPolicy,
  screenDrawing,
} from "../../../src/layout/screen-drawing.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const options = { measureLabel: () => ({ width: 20, height: 12 }) };
const own = pairId("contact", "label:ab", "line:ab");

function drawing(x: number, y = 80) {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  delete map.edges.ab.badge;
  map.edges.ab.label = { text: "Go", at: [x, y] };
  map.edges["ab:next"] = { from: "a", to: "b", path: "M60,38 H80 V115 H60" };
  return map;
}

const facts = (map: ReturnType<typeof drawing>) =>
  routingFacts(map, map, options);

test("a panel label can sink into its own arrow and reports the exemption once", () => {
  const before = facts(drawing(32));
  const after = facts(drawing(25));
  const result = screenDrawing(
    after,
    [before, before],
    inspectorPolicy(after.map),
  );
  expect(result).toEqual({
    safe: true,
    reasons: [{ rule: "exempt", ids: [own] }],
    contacts: [],
    conflicts: [],
  });
  expect(screenDrawing(after, [after], routingPolicy).reasons).toEqual([]);
  expect(screenDrawing(before, [after], routingPolicy).reasons).toEqual([]);
  expect(
    screenDrawing(after, [before], { ...routingPolicy, panel: false }).reasons,
  ).toEqual([{ rule: "deeper", ids: [own] }]);
});

test("an own-arrow contact is still new against either missing reference", () => {
  const before = facts(drawing(32));
  const clean = facts(drawing(45));
  const after = facts(drawing(25));
  for (const refs of [
    [before, clean],
    [clean, before],
  ] as const) {
    const result = screenDrawing(after, refs, routingPolicy);
    expect(result.safe).toBe(false);
    expect(result.reasons).toEqual([{ rule: "new", ids: [own] }]);
  }
});

test("a hidden label cannot pay for a worse total on the visible drawing", () => {
  const draw = (x: number, other: number, move: number) => {
    const map = drawing(x);
    map.edges.ab.badge = [35, 45 - move];
    map.edges["ab:next"].badge = [35, 95 + move];
    map.edges["ab:next"].label = { text: "Next", at: [other, 28] };
    return facts(map);
  };
  // Each badge sinks by less than 0.1 em. The sum exceeds 0.1 em, but
  // the other label's retreat from box a hides that growth in the full map.
  const before = draw(32, 52, 0);
  const after = draw(25, 56, 0.65);
  const saved = structuredClone(after.map);
  for (const refs of [
    [before, after],
    [after, before],
  ] as const) {
    const result = screenDrawing(after, refs, inspectorPolicy(after.map));
    expect(result.safe).toBe(false);
    expect(result.reasons).toEqual([
      { rule: "exempt", ids: [own] },
      {
        rule: "total",
        ids: [
          pairId("contact", "node:a", "step:ab"),
          pairId("contact", "node:b", "step:ab:next"),
        ],
      },
    ]);
    expect(result.conflicts).toEqual(["ab", "ab:next"]);
  }
  expect(after.map).toEqual(saved);
});
