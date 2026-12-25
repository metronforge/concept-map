import { expect, test } from "vitest";
import { refineDrawing } from "../../../src/dom/refine.js";
import type { Geometry } from "../../../src/dom/geometry.js";
import type { SvgDom } from "../../../src/dom/svgDom.js";
import { ResolvedMapSchema } from "../../../src/schema.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing integration partition: omitting node-text input in DOM refinement, or
// measuring only the live label, freezes an arrow number over scenario ink.
// Only browser metrics are synthetic; measurement, variant enumeration, fitting,
// refinement, contact eligibility and annotation placement use production code.
function drawing() {
  const map = ResolvedMapSchema.parse(fixture);
  map.viewBox = [300, 300];
  map.callouts = {};
  map.nodes.a.box = [40, 40, 20, 30];
  map.nodes.b.box = [220, 220, 30, 30];
  map.scenarios[0].repeatBadges = [];
  map.scenarios[0].nodeLabels = { a: "WWWWWWW" };
  map.edges.ab.path = "M50 70 V235 H220";
  map.edges.ab.badge = [90, 55];
  return map;
}

function host(map: ReturnType<typeof drawing>) {
  const doc = {
    fonts: { status: "loaded" },
    defaultView: { getComputedStyle: () => ({ fontSize: "10px" }) },
  };
  const groups = Object.entries(map.nodes).map(([id, node]) => {
    let baseline = node.box[1] + node.box[3] / 2 + 4.5;
    const text = {
      textContent: node.label,
      ownerDocument: doc,
      setAttribute(name: string, value: string) {
        if (name === "y") baseline = Number(value);
      },
      getBBox() {
        return {
          x: node.box[0] + 10,
          y: baseline - 10,
          width: this.textContent.length * 10,
          height: 12,
        };
      },
    };
    return {
      dataset: { node: id },
      parentElement: { append() {} },
      querySelector: () => null, // Untagged node: no browser fitting is needed.
      cloneNode: () => ({
        style: {},
        querySelector: (selector: string) =>
          selector === ".tag" ? null : { ...text },
        remove() {},
      }),
    };
  });
  return { doc, root: rootElement(doc, groups) };
}

function rootElement(doc: object, groups: object[]) {
  const svg = {
    setAttribute() {},
    getBoundingClientRect: () => ({ width: 0 }),
    querySelector: () => null, // No arrow labels or container-width decision.
    querySelectorAll: (selector: string) =>
      selector === ".node" ? groups : [],
  };
  return {
    ownerDocument: doc,
    querySelector: () => svg,
    querySelectorAll: () => groups,
  } as unknown as HTMLElement;
}

function fit(root: HTMLElement, map: ReturnType<typeof drawing>) {
  // These output methods paint geometry/frame data; all placement is real.
  const svg = {
    svg: root.querySelector("svg"),
    applyGeometry() {},
    applyFrame() {},
  } as unknown as SvgDom;
  return refineDrawing(root, map, {} as Geometry, svg, {
    scenario: 0,
    step: 0,
    mode: "step",
  }).map;
}

test("default browser refinement avoids scenario ink only after fonts load", () => {
  const map = drawing();
  const before = structuredClone(map);
  const { doc, root } = host(map);
  doc.fonts.status = "loading";
  expect(fit(root, map).edges.ab.badge).toEqual([90, 55]);
  doc.fonts.status = "loaded";
  const result = fit(root, map);
  const [x, y] = result.edges.ab.badge!;
  // Independent oracle: the seven-glyph scenario occupies [50,49.5,70,12].
  // The circular arrow number has radius 8; it must clear that rectangle.
  const dx = Math.max(50 - x, 0, x - 120);
  const dy = Math.max(49.5 - y, 0, y - 61.5);
  expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(8);
  expect(result.nodes).toEqual(before.nodes);
  expect(result.viewBox).toEqual(before.viewBox);
  expect(result.edges.ab.path).toBe(before.edges.ab.path);
  expect(map).toEqual(before);
});

test("default browser refinement preserves an arrow number clear of base ink", () => {
  const map = drawing();
  delete map.scenarios[0].nodeLabels;
  const { root } = host(map);
  expect(fit(root, map).edges.ab.badge).toEqual([90, 55]);
});
