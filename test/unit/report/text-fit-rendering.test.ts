import { expect, test } from "vitest";
import { checkNodeText } from "../../../src/layout/index";
import { derive } from "../../../src/model/frame";
import { renderSvg } from "../../../src/render/svg";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

function map(tagged: boolean, mono: boolean) {
  const m = ResolvedMapSchema.parse(fixture);
  m.nodes.a.box = [10, 20, 5, 5];
  m.nodes.a.mono = mono;
  if (tagged) m.nodes.a.tag = "Wide tag";
  const base = m.scenarios[0];
  m.scenarios = [
    { ...structuredClone(base), id: "base" },
    { ...structuredClone(base), id: "wide", nodeLabels: { a: "WWWWWWWW" } },
    { ...structuredClone(base), id: "empty", nodeLabels: { a: "" } },
  ];
  m.conceptScenario = "base";
  return m;
}

// Catches drift between report variant selection and the labels actually derived
// and server-rendered, including hidden nodes and an explicitly empty override.
test.each([
  [false, false],
  [false, true],
  [true, false],
  [true, true],
])(
  "report covers rendered variants with tagged=%s and mono=%s",
  (tagged, mono) => {
    const m = map(tagged, mono);
    const findings = checkNodeText(m, m);
    const primary = findings.filter((f) => f.kind === "label");
    expect(primary.map((f) => [f.node, f.scenario, f.text])).toEqual([
      ["a", null, "A"],
      ["a", "base", "A"],
      ["a", "wide", "WWWWWWWW"],
    ]);
    expect(
      findings.filter((f) => f.kind === "tag").map((f) => f.scenario),
    ).toEqual(tagged ? [null, "base", "wide", "empty"] : []);
    for (const finding of findings) {
      // SSR places text at x=20, outside the hand box's right edge x=15.
      expect(finding.overflow.right).toBeGreaterThan(0);
      expect(finding.measurement).toBe("estimated");
    }
    for (const [scenario, label] of ["A", "WWWWWWWW", ""].entries()) {
      for (const mode of ["step", "all"] as const) {
        for (const step of [0, 1]) {
          const frame = derive(m, { scenario, step, mode });
          expect(frame.nodes.a.label).toBe(label);
          const svg = renderSvg(m, { frame });
          const node = svg.match(/data-node="a"[^>]*>(.*?)<\/g>/)![1];
          expect(node).toContain('width="5" height="5"');
          expect(node).toContain(
            `<text x="20" y="${tagged ? 37 : 27}" class="${mono ? "mono" : ""}">${label}</text>`,
          );
          expect(node.includes('class="tag">Wide tag</text>')).toBe(tagged);
        }
      }
    }
  },
);

// An enlarged hand box must clear the same warnings without changing text or
// scenario selection; checking source geometry instead would leave them behind.
test.each([false, true])(
  "resolved box size controls SSR text fit with tagged=%s",
  (tagged) => {
    const source = map(tagged, false);
    const resolved = structuredClone(source);
    resolved.nodes.a.box = [10, 20, 400, 100];
    expect(checkNodeText(source, source).length).toBeGreaterThan(0);
    expect(checkNodeText(source, resolved)).toEqual([]);
    const frame = derive(resolved, { scenario: 1, step: 0, mode: "step" });
    const node = renderSvg(resolved, { frame }).match(
      /data-node="a"[^>]*>(.*?)<\/g>/,
    )![1];
    expect(node).toContain('width="400" height="100"');
    expect(node).toContain(
      `<text x="20" y="${tagged ? 37 : 74.5}" class="">WWWWWWWW</text>`,
    );
  },
);
