import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import type { ResolvedMap } from "../../../src/schema.js";
import { newRoutingDefects } from "../../../src/layout/routing-defects.js";
import { check } from "../../../src/layout/stages/report.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

const options = { measureLabel: () => ({ width: 20, height: 12 }) };
function clean() {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  return map;
}
function defects(before: ResolvedMap, after: ResolvedMap) {
  return newRoutingDefects(before, before, after, options).map(({ a, b }) => [
    a,
    b,
  ]);
}

const cases: [string, (map: ResolvedMap) => void, string, string][] = [
  [
    "label/line",
    (m) => {
      m.edges.ab.label = { text: "Go", at: [30, 80] };
    },
    "label:ab",
    "line:ab",
  ],
  [
    "label/box",
    (m) => {
      m.edges.ab.label = { text: "Go", at: [20, 30] };
    },
    "label:ab",
    "node:a",
  ],
  [
    "step/box",
    (m) => {
      m.edges.ab.badge = [35, 25];
    },
    "node:a",
    "step:ab",
  ],
  [
    "step/label",
    (m) => {
      m.edges.ab.label = { text: "Go", at: [40, 74] };
    },
    "label:ab",
    "step:ab",
  ],
  [
    "repeat/step",
    (m) => {
      const end = m.scenarios[0].steps[1];
      m.scenarios[0].steps.push({ ...end, id: "again" });
      m.scenarios[0].repeatBadges = [
        { edge: "ab", step: "again", at: [38, 74] },
      ];
    },
    "step:ab",
    "repeat:0:0:again",
  ],
  [
    "line/box",
    (m) => {
      m.nodes.c.box = [20, 60, 30, 20];
    },
    "node:c",
    "line:ab",
  ],
  [
    "label/label",
    (m) => {
      m.edges.ab.label = { text: "Go", at: [80, 80] };
      m.edges.other.label = { text: "Go", at: [85, 80] };
    },
    "label:ab",
    "label:other",
  ],
];

test.each(cases)(
  "detects new %s defects using the existing hard check",
  (_, change, a, b) => {
    const before = clean();
    before.nodes.c = { label: "C", layer: "client", box: [100, 140, 30, 20] };
    before.edges.other = { from: "a", to: "b", path: "M60,25 H180 V115 H60" };
    const after = structuredClone(before);
    change(after);
    expect(defects(before, after)).toContainEqual([a, b]);
  },
);

test("does not refuse an unchanged drawing with existing defects", () => {
  const before = clean();
  before.edges.ab.label = { text: "Go", at: [30, 80] };
  expect(check(before, before, options).hard).toBeGreaterThan(0);
  expect(defects(before, structuredClone(before))).toEqual([]);
});

test("removing one defect cannot hide a new defect with the same total", () => {
  const before = clean();
  before.edges.ab.badge = [35, 25];
  const after = structuredClone(before);
  after.edges.ab.badge = [35, 115];
  expect(check(before, before, options).hard).toBe(1);
  expect(check(before, after, options).hard).toBe(1);
  expect(defects(before, after)).toEqual([["node:b", "step:ab"]]);
});

test("supplied font metrics are used independently of recorded measurements", () => {
  const before = clean();
  const after = structuredClone(before);
  after.edges.ab.label = { text: "Go", at: [30, 80] };
  after.measurement = {
    name: "untrusted",
    labels: { ab: { width: 0, height: 0 } },
  };
  expect(defects(before, after)).toContainEqual(["label:ab", "line:ab"]);
  expect(
    newRoutingDefects(before, before, after, {
      measureLabel: () => ({ width: 1, height: 1 }),
    }),
  ).toEqual([]);
});

test("a new tight contact is not a hard defect", () => {
  const before = clean();
  before.edges.ab.badge = [100, 70];
  const after = structuredClone(before);
  after.edges.ab.label = { text: "Go", at: [37, 80] };
  expect(check(before, after, options).labels.lines[0].band).toBe("tight");
  expect(defects(before, after)).toEqual([]);
});

test("one repeat badge leaving a box cannot hide another badge arriving", () => {
  const before = clean();
  before.edges.other = { from: "a", to: "b", path: "M60,25 H180 V115 H60" };
  before.scenarios[0].repeatBadges = [
    { edge: "ab", step: "end", at: [35, 25] },
    { edge: "other", step: "end", at: [100, 160] },
  ];
  const after = structuredClone(before);
  after.scenarios[0].repeatBadges![0].at = [100, 160];
  after.scenarios[0].repeatBadges![1].at = [35, 25];
  expect(check(before, before, options).hard).toBe(1);
  expect(check(before, after, options).hard).toBe(1);
  expect(defects(before, after)).toEqual([["node:a", "repeat:0:1:end"]]);
});

// #201: an existing pair counts again only when it gets clearly deeper.
function badgeAt(y: number) {
  const map = clean();
  map.edges.ab.badge = [35, y];
  return map;
}

test("an existing defect that gets much deeper counts as new", () => {
  // The badge (radius 8) overlaps node a's bottom edge (y = 40) by 3, then 14.
  expect(defects(badgeAt(45), badgeAt(34))).toEqual([["node:a", "step:ab"]]);
});

test("an existing defect that gets shallower or stays within tolerance does not", () => {
  expect(defects(badgeAt(34), badgeAt(45))).toEqual([]);
  // 0.5 units deeper is less than the 0.1 em tolerance (1.05 units).
  expect(defects(badgeAt(45), badgeAt(44.5))).toEqual([]);
});

test("an unchanged deep defect is not new, while a new pair still is", () => {
  expect(defects(badgeAt(34), badgeAt(34))).toEqual([]);
  const after = badgeAt(34);
  after.edges.ab.label = { text: "Go", at: [30, 80] };
  expect(defects(badgeAt(34), after)).toEqual([["label:ab", "line:ab"]]);
});

test("arrow text shown in the panel may sink deeper; other pairs may not", () => {
  // Any arrow-label defect moves the labels to the panel (labelsInPanel).
  const label = (x: number) => {
    const map = clean();
    map.edges.ab.label = { text: "Go", at: [x, 80] };
    return map;
  };
  // The label crosses its own line by 0.29 em, then by 0.95 em.
  expect(defects(label(32), label(25))).toEqual([]);
  const after = label(25);
  after.edges.ab.badge = [35, 34];
  const before = label(32);
  before.edges.ab.badge = [35, 45];
  expect(defects(before, after)).toEqual([["node:a", "step:ab"]]);
});
