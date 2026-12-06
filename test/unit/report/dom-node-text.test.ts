import { expect, it, vi } from "vitest";
import { nodeTextBounds } from "../../../src/layout/index.js";
import * as browser from "../../../src/dom/measureLabel";
import * as nodeText from "../../../src/dom/nodeTextMeasurer.js";
import { occupiedExtents } from "../../../src/layout/occupied-extent.js";
import { ResolvedMapSchema } from "../../../src/schema";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Synthetic SVG metrics test adapter wiring; real font geometry is tested in CI.
function setup(tagged = false) {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = [10, 20, 100, 60];
  map.nodes.a.label = "base";
  map.nodes.a.tag = tagged ? "tag" : undefined;
  map.scenarios[0].nodeLabels = { a: "wide" };
  const removed = vi.fn();
  const appended = vi.fn();
  const fail = { value: false };
  function text(content: string, y: number) {
    const attrs = new Map<string, string>([["y", String(y)]]);
    return {
      textContent: content,
      setAttribute: (k: string, v: string) => attrs.set(k, v),
      removeAttribute: (k: string) => attrs.delete(k),
      getComputedTextLength: () => 30,
      getBBox() {
        if (fail.value) throw new Error("unavailable geometry");
        return {
          x: 20,
          y: Number(attrs.get("y")) - 8,
          width: this.textContent.length * 10,
          height: 10,
        };
      },
    };
  }
  const main = text("currently drawn", 54.5);
  const tag = text("tag", 52);
  const clone = {
    style: {},
    remove: removed,
    querySelector: (s: string) => (s === ".tag" ? (tagged ? tag : null) : main),
  };
  const original = {
    dataset: { node: "a" },
    cloneNode: vi.fn(() => clone),
    parentElement: { append: appended },
  };
  let ready!: () => void;
  const root = {
    ownerDocument: {
      fonts: {
        ready: new Promise<void>((resolve) => {
          ready = resolve;
        }),
      },
      defaultView: { getComputedStyle: () => ({ fontSize: "10px" }) },
    },
    querySelectorAll: () => [original],
  } as unknown as HTMLElement;
  Object.assign(main, { ownerDocument: root.ownerDocument });
  Object.assign(tag, { ownerDocument: root.ownerDocument });
  return { root, map, original, clone, main, removed, appended, ready, fail };
}

it("waits for real fonts before returning a node measurer", async () => {
  const f = setup();
  const done = vi.fn();
  const pending = browser.createNodeTextMeasurer(f.root, f.map).then(done);
  await Promise.resolve();
  expect(done).not.toHaveBeenCalled();
  f.ready();
  await pending;
  expect(done).toHaveBeenCalledOnce();
  expect(f.original.cloneNode).not.toHaveBeenCalled();
});

for (const tagged of [false, true])
  it(`measures isolated ${tagged ? "tagged" : "untagged"} variants without changing live text`, async () => {
    const f = setup(tagged);
    f.ready();
    const measure = await browser.createNodeTextMeasurer(f.root, f.map);
    const result = measure({
      node: "a",
      scenario: null,
      kind: "label",
      text: "WWWWWW",
    });
    expect(result).toEqual({
      box: [20, tagged ? 29 : 46.5, 60, 10],
      fontSize: 10,
      measurement: "measured",
      uncertainty: 10 / 64,
    });
    expect(f.appended).toHaveBeenCalledWith(f.clone);
    expect(f.clone.style).toMatchObject({
      visibility: "hidden",
      pointerEvents: "none",
    });
    expect(f.removed).toHaveBeenCalledOnce();
  });

it("uses the requested scenario label when fitting a tag", async () => {
  const f = setup(true);
  f.ready();
  const measure = await browser.createNodeTextMeasurer(f.root, f.map);
  measure({
    node: "a",
    scenario: f.map.scenarios[0].id,
    kind: "tag",
    text: "tag",
  });
  expect(f.main.textContent).toBe("wide");
  f.map.scenarios[0].nodeLabels!.a = "";
  measure({
    node: "a",
    scenario: f.map.scenarios[0].id,
    kind: "tag",
    text: "tag",
  });
  expect(f.main.textContent).toBe("");
  delete f.map.scenarios[0].nodeLabels!.a;
  measure({
    node: "a",
    scenario: f.map.scenarios[0].id,
    kind: "tag",
    text: "tag",
  });
  expect(f.main.textContent).toBe("base");
});

it("removes the clone when SVG geometry fails", async () => {
  const f = setup();
  f.ready();
  const measure = await browser.createNodeTextMeasurer(f.root, f.map);
  f.fail.value = true;
  expect(() =>
    measure({ node: "a", scenario: null, kind: "label", text: "base" }),
  ).toThrow("unavailable geometry");
  expect(f.removed).toHaveBeenCalledOnce();
});

for (const labels of [undefined, {}, Object.create({ a: "inherited" })])
  it("falls back to base text when a tag's scenario owns no override", async () => {
    const f = setup(true);
    f.map.scenarios[0].nodeLabels = labels;
    f.ready();
    const measure = await browser.createNodeTextMeasurer(f.root, f.map);
    measure({
      node: "a",
      scenario: f.map.scenarios[0].id,
      kind: "tag",
      text: "tag",
    });
    expect(f.main.textContent).toBe("base");
  });

it("fits a base tag independently of the currently selected scenario", async () => {
  const f = setup(true);
  f.ready();
  const measure = await browser.createNodeTextMeasurer(f.root, f.map);
  measure({ node: "a", scenario: null, kind: "tag", text: "tag" });
  expect(f.main.textContent).toBe("base");
});

it("rejects a node missing from the drawing instead of claiming a measurement", async () => {
  const f = setup();
  f.ready();
  const measure = await browser.createNodeTextMeasurer(f.root, f.map);
  expect(() =>
    measure({ node: "missing", scenario: null, kind: "label", text: "base" }),
  ).toThrow("Node not drawn: missing");
  expect(f.appended).not.toHaveBeenCalled();
});

// Missing browser-to-occupied partition: omitting scenario variants from the
// adapter leaves wide real-font ink outside the node's occupied geometry.
it("reserves browser-measured scenario ink after fonts load", async () => {
  const f = setup();
  delete f.map.nodes.b;
  f.map.callouts = {};
  f.map.scenarios[0].steps = [];
  f.map.scenarios[0].nodeLabels = { a: "WWWWWWWWWWWW" };
  const pending = browser.createNodeTextMeasurer(f.root, f.map);
  f.ready();
  const measure = nodeTextBounds(f.map, await pending);
  const before = structuredClone(f.map);
  const extent = occupiedExtents(f.map, 10.5, measure).a;
  // Fake SVG metrics put all glyphs at x=20 with 10 units per glyph:
  // the scenario ends at x=140, beyond the node's right side at x=110.
  expect(extent.box).toEqual([10, 20, 130, 60]);
  expect(extent.textMeasurement).toBe("measured");
  expect(
    extent.parts.filter((p) => p.id.startsWith("node-text:")),
  ).toHaveLength(2);
  expect(f.map).toEqual(before);
});

// Missing partition: default synchronous refinement must defer node ink until
// fonts load, then use the same isolated variant measurements as the async API.
it("offers synchronous node measurements only while fonts are loaded", () => {
  const f = setup();
  const fonts = f.root.ownerDocument.fonts;
  Object.assign(fonts, { status: "loading" });
  expect(nodeText.readyNodeTextMeasurer(f.root, f.map)).toBeUndefined();
  expect(f.original.cloneNode).not.toHaveBeenCalled();
  Object.assign(fonts, { status: "loaded" });
  const measure = nodeText.readyNodeTextMeasurer(f.root, f.map)!;
  expect(
    measure({ node: "a", scenario: null, kind: "label", text: "WWWWWW" }),
  ).toEqual({
    box: [20, 46.5, 60, 10],
    fontSize: 10,
    measurement: "measured",
    uncertainty: 10 / 64,
  });
  expect(f.removed).toHaveBeenCalledOnce();
  Object.assign(fonts, { status: "loading" });
  expect(nodeText.readyNodeTextMeasurer(f.root, f.map)).toBeUndefined();
});
