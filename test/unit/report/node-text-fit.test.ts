import { expect, test } from "vitest";
import { fc, test as property } from "@fast-check/vitest";
import { ResolvedMapSchema } from "../../../src/schema";
import {
  nodeTextFit,
  type NodeTextMeasurement,
} from "../../../src/layout/stages/node-text-fit";
import fixture from "../../fixtures/map.json" with { type: "json" };

function map(tag?: string) {
  const m = ResolvedMapSchema.parse(fixture);
  m.nodes.a.box = [10, 20, 40, 30];
  m.nodes.a.tag = tag;
  m.scenarios[0].nodeLabels = { a: "Wide WWW" };
  return m;
}
const inside: NodeTextMeasurement = {
  box: [20, 25, 20, 10],
  fontSize: 10,
  measurement: "measured",
  uncertainty: 0.2,
};

test("checks base, inherited and overridden labels and tags independently", () => {
  const m = map("tag");
  m.scenarios.push({ ...m.scenarios[0], id: "empty", nodeLabels: { a: "" } });
  const report = nodeTextFit(m, m, (variant) => ({
    ...inside,
    box: variant.text === "Wide WWW" ? [20, 25, 50, 10] : [20, 25, 20, 10],
  }));
  // Node b is at y=100: this also proves that the drawn box belongs to the node.
  expect(report).toEqual([
    {
      node: "a",
      scenario: "normal",
      kind: "label",
      text: "Wide WWW",
      overflow: { left: 0, top: 0, right: 2, bottom: 0 },
      measurement: "measured",
      uncertainty: 0.02,
    },
    ...[null, "normal", "empty"].map((scenario) => ({
      node: "b",
      scenario,
      kind: "label",
      text: "B",
      overflow: { left: 0, top: 7.5, right: 0, bottom: 0 },
      measurement: "measured",
      uncertainty: 0.02,
    })),
  ]);
});

test.each([
  [[10, 20, 40, 30], null],
  [[9, 20, 40, 30], { left: 0.1, top: 0, right: 0, bottom: 0 }],
  [[10, 19, 40, 30], { left: 0, top: 0.1, right: 0, bottom: 0 }],
  [[11, 20, 40, 30], { left: 0, top: 0, right: 0.1, bottom: 0 }],
  [[10, 21, 40, 30], { left: 0, top: 0, right: 0, bottom: 0.1 }],
] as const)("judges every side at the boundary: %j", (box, overflow) => {
  const m = map();
  const result = nodeTextFit(m, m, () => ({ ...inside, box: [...box] }));
  const base = result.find((r) => r.node === "a" && r.scenario === null);
  if (overflow) expect(base?.overflow).toEqual(overflow);
  else expect(base).toBeUndefined();
});

test.each([undefined, "", "tag"])(
  "enumerates scenario tags only when rendered: %j",
  (tag) => {
    const m = map(tag);
    const result = nodeTextFit(m, m, () => ({
      ...inside,
      box: [0, 0, 100, 100],
      measurement: "estimated",
    }));
    expect(
      result
        .filter((r) => r.node === "a")
        .map((r) => [r.scenario, r.kind, r.text]),
    ).toEqual([
      [null, "label", "A"],
      ...(tag ? [[null, "tag", tag]] : []),
      ["normal", "label", "Wide WWW"],
      ...(tag ? [["normal", "tag", tag]] : []),
    ]);
    expect(result.every((r) => r.measurement === "estimated")).toBe(true);
  },
);

test("uses source text against resolved boxes", () => {
  const resolved = map();
  const source = structuredClone(resolved);
  source.nodes.a.label = "Source";
  source.nodes.a.box = [0, 0, 1000, 1000];
  resolved.nodes.a.label = "Different";
  const result = nodeTextFit(source, resolved, (variant) => ({
    ...inside,
    box: [20, 25, variant.text === "Source" ? 50 : 1, 10],
  }));
  expect(
    result.find((r) => r.node === "a" && r.scenario === null),
  ).toMatchObject({
    text: "Source",
    overflow: { right: 2 },
  });
});

property.prop([
  fc.tuple(
    fc.integer({ min: -100, max: 100 }),
    fc.integer({ min: -100, max: 100 }),
    fc.integer({ min: 1, max: 100 }),
    fc.integer({ min: 1, max: 100 }),
  ),
  fc.tuple(
    fc.integer({ min: -100, max: 100 }),
    fc.integer({ min: -100, max: 100 }),
    fc.integer({ min: 0, max: 100 }),
    fc.integer({ min: 1, max: 100 }),
  ),
])("agrees with an independent corner-containment oracle", (box, text) => {
  const m = map();
  m.nodes.a.box = box;
  const reports = nodeTextFit(m, m, () => ({ ...inside, box: text }));
  const corners = [
    [text[0], text[1]],
    [text[0] + text[2], text[1] + text[3]],
  ];
  const contained = corners.every(
    ([x, y]) =>
      x >= box[0] &&
      x <= box[0] + box[2] &&
      y >= box[1] &&
      y <= box[1] + box[3],
  );
  const base = reports.find((r) => r.node === "a" && r.scenario === null);
  expect(base === undefined).toBe(contained);
  if (base) {
    const overflow = Object.values(base.overflow);
    expect(overflow.every((n) => Number.isFinite(n) && n >= 0)).toBe(true);
    expect(overflow.some((n) => n > 0)).toBe(true);
  }
});

test.each([
  { fontSize: 0 },
  { fontSize: NaN },
  { fontSize: Infinity },
  { fontSize: Number.MIN_VALUE },
  { box: [Number.MAX_VALUE, 0, Number.MAX_VALUE, 10] },
  { uncertainty: -1 },
  { uncertainty: NaN },
  { box: [0, 0, -1, 10] },
  { box: [0, 0, 10, 0] },
  { box: [NaN, 0, 1, 1] },
])("rejects invalid text geometry: %j", (change) => {
  const m = map();
  expect(() =>
    nodeTextFit(m, m, () => ({ ...inside, ...change }) as NodeTextMeasurement),
  ).toThrow(/Invalid node text measurement/);
});

test("does not replace an empty override or use an inherited override", () => {
  const m = map();
  m.scenarios[0].nodeLabels = { a: "" };
  const empty = nodeTextFit(m, m, () => ({ ...inside, box: [0, 0, 100, 100] }));
  expect(empty.filter((r) => r.node === "a").map((r) => r.scenario)).toEqual([
    null,
  ]);
  m.scenarios[0].nodeLabels = Object.create({ a: "Inherited" });
  const inherited = nodeTextFit(m, m, () => ({
    ...inside,
    box: [0, 0, 100, 100],
  }));
  expect(inherited.filter((r) => r.node === "a").map((r) => r.text)).toEqual([
    "A",
    "A",
  ]);
  m.scenarios[0].nodeLabels = undefined;
  expect(
    nodeTextFit(m, m, () => ({ ...inside, box: [0, 0, 100, 100] })),
  ).toEqual(inherited);
});

property.prop([
  fc.integer({ min: 1, max: 8 }),
  fc.boolean(),
  fc.array(fc.constantFrom("a", "b"), { minLength: 1, maxLength: 10 }),
])(
  "containment is independent of step counts, node visits and badge display",
  (count, badges, visits) => {
    const m = map("tag");
    const measure = () => ({
      ...inside,
      box: [0, 0, 100, 100] as [number, number, number, number],
    });
    const before = nodeTextFit(m, m, measure);
    m.scenarios[0].display.nodeBadges = badges;
    m.scenarios[0].steps = Array.from({ length: count }, (_, i) => ({
      ...m.scenarios[0].steps[0],
      id: `step-${i}`,
      show: visits,
      current: [visits[i % visits.length]],
      edges: [],
    }));
    expect(nodeTextFit(m, m, measure)).toEqual(before);
  },
);

property.prop([fc.constantFrom(0.25, 0.5, 2, 4)])(
  "scaling text, boxes and allowance preserves overflow in em",
  (scale) => {
    const m = map("tag");
    const measured = {
      ...inside,
      box: [0, 0, 100, 100] as [number, number, number, number],
    };
    const before = nodeTextFit(m, m, () => measured);
    for (const node of Object.values(m.nodes))
      node.box = node.box.map((n) => n * scale) as typeof node.box;
    expect(
      nodeTextFit(m, m, () => ({
        ...measured,
        box: measured.box.map((n) => n * scale) as typeof measured.box,
        fontSize: measured.fontSize * scale,
        uncertainty: measured.uncertainty * scale,
      })),
    ).toEqual(before);
  },
);
