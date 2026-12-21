import { afterEach, expect, test, vi } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { inspectorPolicy } from "../../../src/layout/inspect-routes.js";
import { pairId, routingFacts } from "../../../src/layout/route-facts.js";
import { newRoutingDefects } from "../../../src/layout/routing-defects.js";
import {
  routingPolicy,
  screenDrawing,
} from "../../../src/layout/screen-drawing.js";
import * as presentation from "../../../src/layout/stages/presentation.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

afterEach(() => vi.restoreAllMocks());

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

test("the chosen presentation can keep the same label on the drawing", () => {
  const before = facts(drawing(32));
  // The current fixed-width chooser always moves conflicting labels. Hold
  // the defect constant and vary just the presentation's answer.
  const choice = vi.spyOn(presentation, "labelsInPanel").mockReturnValue(false);
  const after = facts(drawing(25));
  const result = screenDrawing(after, [before], routingPolicy);
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([{ rule: "deeper", ids: [own] }]);
  expect(choice).toHaveBeenCalledTimes(1);
});

test("two panel labels still count against each other", () => {
  function overlapping(x: number) {
    const map = drawing(100);
    map.edges["ab:next"].label = { text: "Next", at: [x, 80] };
    return facts(map);
  }
  const result = screenDrawing(
    overlapping(110),
    [overlapping(117)],
    routingPolicy,
  );
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    { rule: "deeper", ids: [pairId("contact", "label:ab", "label:ab:next")] },
  ]);
});

test("non-exempt label contacts contribute to the total depth", () => {
  const draw = (move: number) => {
    const map = drawing(77 - move);
    map.edges["ab:next"].label = { text: "Next", at: [56 - move, 28] };
    return facts(map);
  };
  const result = screenDrawing(draw(0.65), [draw(0)], routingPolicy);
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    {
      rule: "total",
      ids: [
        pairId("contact", "label:ab", "line:ab:next"),
        pairId("contact", "label:ab:next", "node:a"),
      ],
    },
  ]);
});

test.each([
  ["another arrow", 77, 70, 80, "line:ab:next"],
  ["a box", 56, 52, 28, "node:a"],
] as const)("a panel label cannot sink into %s", (_, from, to, y, object) => {
  const before = drawing(from, y);
  const after = drawing(to, y);
  const result = screenDrawing(facts(after), [facts(before)], routingPolicy);
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    { rule: "deeper", ids: [pairId("contact", "label:ab", object)] },
  ]);
  expect(newRoutingDefects(before, before, after, options)).toMatchObject([
    { a: "label:ab", b: object },
  ]);
});

test("two panel labels share a single presentation decision across retries", () => {
  function both(x: number) {
    const map = drawing(x);
    map.edges["ab:next"].label = { text: "Next", at: [x + 45, 80] };
    return facts(map);
  }
  const before = both(32);
  const choice = vi.spyOn(presentation, "labelsInPanel");
  const after = both(25);
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = screenDrawing(after, [before, before], routingPolicy);
    expect(result.safe).toBe(true);
    expect(result.reasons).toEqual([
      { rule: "exempt", ids: [own] },
      {
        rule: "exempt",
        ids: [pairId("contact", "label:ab:next", "line:ab:next")],
      },
    ]);
  }
  expect(choice).toHaveBeenCalledTimes(1);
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

test("a deeper contact with a step still rejects an exempt own-arrow pair", () => {
  const draw = (x: number) => {
    const map = drawing(x);
    map.edges.ab.badge = [26, 70];
    return facts(map);
  };
  const after = draw(25);
  const result = screenDrawing(after, [draw(32)], inspectorPolicy(after.map));
  expect(result.safe).toBe(false);
  expect(result.reasons).toEqual([
    { rule: "exempt", ids: [own] },
    { rule: "deeper", ids: [pairId("contact", "label:ab", "step:ab")] },
  ]);
  expect(result.contacts).toMatchObject([{ a: "label:ab", b: "step:ab" }]);
  expect(result.conflicts).toEqual(["ab"]);
});

test("labels that touch no line need no presentation decision during screening", () => {
  const choice = vi.spyOn(presentation, "labelsInPanel");
  const before = facts(drawing(56, 28));
  const after = facts(drawing(52, 28));
  expect(screenDrawing(after, [before], routingPolicy).safe).toBe(false);
  expect(choice).not.toHaveBeenCalled();
});
