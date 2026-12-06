import { expect, test } from "vitest";
import {
  check,
  checkNodeText,
  describeDefects,
  layout,
} from "../../../src/layout/index";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

function map() {
  const m = ResolvedMapSchema.parse(fixture);
  m.nodes.a.box = [10, 0, 30, 40];
  m.nodes.a.label = "A";
  m.scenarios[0].repeatBadges = [];
  // Box a touches the top edge; its callout marker would cross the viewport.
  m.callouts = {};
  m.scenarios[0].nodeLabels = { a: "WWWWWWWWWW" };
  return m;
}

test("reports scenario text overflow without adding hard defects or rejecting strict hand maps", async () => {
  const m = map();
  const report = check(m, m);
  const findings = checkNodeText(m, m);
  expect(findings).toEqual([
    expect.objectContaining({
      node: "a",
      scenario: "normal",
      kind: "label",
      text: "WWWWWWWWWW",
      measurement: "estimated",
      uncertainty: 0,
    }),
  ]);
  expect(findings[0].overflow.right).toBeGreaterThan(5);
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
  const findings = checkNodeText(source, m);
  expect(
    findings.filter((r) => r.node === "a").map((r) => [r.scenario, r.kind]),
  ).toEqual([
    [null, "label"],
    [null, "tag"],
    ["normal", "label"],
    ["normal", "tag"],
  ]);
  expect(findings[0].overflow.bottom).toBeGreaterThan(0);
});

test("accepts independent positioned real-font measurements with uncertainty in em", () => {
  const m = map();
  const findings = checkNodeText(m, m, (variant) => {
    const [x, y, w] = m.nodes[variant.node].box;
    return {
      box: [x - 2, y, w + 6, 8],
      fontSize: 4,
      measurement: "measured",
      uncertainty: 1,
    };
  });
  expect(findings).toHaveLength(4);
  for (const finding of findings) {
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
  const wide = checkNodeText(m, m).filter((r) => r.node === "a");
  expect(wide[0].overflow.right).toBeGreaterThan(wide[1].overflow.right);
  m.scenarios[0].nodeLabels = { a: "  WWW\n\t  " };
  const whitespace = checkNodeText(m, m).filter((r) => r.node === "a");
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
    const [wide, narrow] = checkNodeText(m, m).filter((r) => r.node === "a");
    if (mono) expect(wide.overflow.right).toBeCloseTo(narrow.overflow.right);
    else expect(wide.overflow.right).toBeGreaterThan(narrow.overflow.right);
  },
);
