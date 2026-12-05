import { expect, test } from "vitest";
import { check, describeDefects, layout } from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json";

function map() {
  const m = ResolvedMapSchema.parse(fixture);
  m.nodes.a.box = [10, 0, 30, 40];
  m.nodes.a.label = "A";
  m.scenarios[0].repeatBadges = [];
  m.scenarios[0].nodeLabels = { a: "WWWWWWWWWW" };
  return m;
}

test("reports scenario text overflow without adding hard defects or rejecting strict hand maps", async () => {
  const m = map();
  const report = check(m, m);
  expect(report.textFit).toEqual([
    expect.objectContaining({
      node: "a",
      scenario: "normal",
      kind: "label",
      text: "WWWWWWWWWW",
      measurement: "estimated",
      uncertainty: 0,
    }),
  ]);
  expect(report.textFit[0].overflow.right).toBeGreaterThan(5);
  expect(report.hard).toBe(0);
  expect(describeDefects(report)).toEqual([]);
  await expect(
    layout(
      m,
      {
        layout: async () => {
          throw new Error("hand map must bypass engine");
        },
      },
      { strict: true },
    ),
  ).resolves.toEqual(m);
});

test("checks tags and tiny boxes, with source text and resolved geometry", () => {
  const m = map();
  m.nodes.a.box = [10, 0, 1, 1];
  m.nodes.a.tag = "Wide tag";
  const source = structuredClone(m);
  source.nodes.a.box = [0, 0, 1000, 1000];
  const report = check(source, m);
  expect(
    report.textFit
      .filter((r) => r.node === "a")
      .map((r) => [r.scenario, r.kind]),
  ).toEqual([
    [null, "label"],
    [null, "tag"],
    ["normal", "label"],
    ["normal", "tag"],
  ]);
  expect(report.textFit[0].overflow.bottom).toBeGreaterThan(0);
});

test("accepts independent positioned real-font measurements with uncertainty in em", () => {
  const m = map();
  const report = check(m, m, {
    measureNodeText: (variant) => {
      const [x, y, w] = m.nodes[variant.node].box;
      return {
        box: [x - 2, y, w + 6, 8],
        fontSize: 4,
        measurement: "measured",
        uncertainty: 1,
      };
    },
  });
  expect(report.textFit).toHaveLength(4);
  for (const finding of report.textFit) {
    expect(finding).toMatchObject({
      overflow: { left: 0.5, top: 0, right: 1, bottom: 0 },
      measurement: "measured",
      uncertainty: 0.25,
    });
  }
});

test("default estimates collapse SVG whitespace and keep wide glyphs wider", () => {
  const m = map();
  m.nodes.a.box[2] = 1;
  m.nodes.a.label = "WWW";
  m.scenarios[0].nodeLabels = { a: "iii" };
  const wide = check(m, m).textFit.filter((r) => r.node === "a");
  expect(wide[0].overflow.right).toBeGreaterThan(wide[1].overflow.right);
  m.scenarios[0].nodeLabels = { a: "  WWW\n\t  " };
  const whitespace = check(m, m).textFit.filter((r) => r.node === "a");
  expect(whitespace[0].overflow).toEqual(whitespace[1].overflow);
});

test.each([false, true])(
  "estimates proportional and mono labels with mono=%s",
  (mono) => {
    const m = map();
    m.nodes.a.mono = mono;
    m.nodes.a.box[2] = 1;
    m.nodes.a.label = "WWW";
    m.scenarios[0].nodeLabels = { a: "iii" };
    const [wide, narrow] = check(m, m).textFit.filter((r) => r.node === "a");
    if (mono) expect(wide.overflow.right).toBeCloseTo(narrow.overflow.right);
    else expect(wide.overflow.right).toBeGreaterThan(narrow.overflow.right);
  },
);
