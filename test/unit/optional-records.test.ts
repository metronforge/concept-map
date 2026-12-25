import { expect, test, vi } from "vitest";
import { sizeLabels, type Geometry } from "../../src/dom/geometry.js";
import fc from "fast-check";
import { reduce } from "../../src/model/state.js";
import {
  SourceMapSchema,
  ResolvedMapSchema,
  derive,
  initialState,
  renderSvg,
} from "../../src/index.js";
import { layout, refine, fontTableMeasurer } from "../../src/layout/index.js";
import type { LayoutEngine } from "../../src/layout/types.js";
import { channelInput } from "../../src/layout/route/channel-input.js";
import { renderArrowLabel } from "../../src/render/arrow-label.js";

const names = [
  "constructor",
  "toString",
  "hasOwnProperty",
  "valueOf",
  "isPrototypeOf",
  "ordinary",
];
const legalId = fc.stringMatching(/^[A-Za-z][A-Za-z0-9_-]{0,12}$/);
const engine: LayoutEngine = {
  async layout(graph) {
    return {
      nodes: Object.fromEntries(
        graph.nodes.map((n) => [n.id, [16, 16, n.width, n.height]]),
      ),
      edges: {},
      lanes: {},
    };
  },
};
function source(id: string, mode: string) {
  return SourceMapSchema.parse({
    format: 3,
    id: "test",
    title: "Test",
    layers: { core: { label: "Core" } },
    nodes: { [id]: { label: "Base", layer: "core" } },
    edges: {},
    scenarios: [
      {
        id: "scenario",
        label: "Scenario",
        ...(mode === "absent"
          ? {}
          : { nodeLabels: mode === "empty" ? {} : { [id]: "Override" } }),
        steps: [0, 1].map((n) => ({
          id: `step${n}`,
          title: "Step",
          text: "",
          show: [id],
          current: [id],
        })),
      },
    ],
  });
}
async function checkLabels(id: string, mode: string) {
  const parsed = source(id, mode);
  const resolved = ResolvedMapSchema.parse({
    ...parsed,
    viewBox: [120, 100],
    nodes: { [id]: { ...parsed.nodes[id], box: [16, 16, 80, 36] } },
  });
  const want = mode === "explicit" ? "Override" : "Base";
  for (const state of [
    initialState,
    reduce(resolved, initialState, { type: "next" }),
    reduce(resolved, initialState, { type: "mode", mode: "all" }),
  ]) {
    expect(derive(resolved, state).nodes[id].label).toBe(want);
  }
  expect(renderSvg(resolved)).toContain(want);
  const placed = await layout(parsed, engine);
  expect(placed.nodes[id].box.every(Number.isFinite)).toBe(true);
  if (mode === "explicit") expect(placed.nodes[id].box[2]).toBeGreaterThan(60);
  else expect(placed.nodes[id].box[2]).toBe(60);
  expect(derive(placed, initialState).nodes[id].label).toBe(want);
}
test.each(names)(
  "ignores inherited label overrides for %s through parsed public APIs",
  async (id) => {
    for (const mode of ["absent", "empty", "explicit"])
      await checkLabels(id, mode);
  },
);
test("optional labels keep own-key semantics for generated legal IDs", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.oneof(fc.constantFrom(...names), legalId),
      async (id) => {
        for (const mode of ["absent", "empty", "explicit"])
          await checkLabels(id, mode);
      },
    ),
    { numRuns: 30 },
  );
});
function arrowMap(id: string) {
  const parsed = source("node", "absent");
  return ResolvedMapSchema.parse({
    ...parsed,
    viewBox: [300, 200],
    nodes: { node: { ...parsed.nodes.node, box: [16, 16, 80, 36] } },
    edges: {
      [id]: {
        from: "node",
        to: "node",
        path: "M96,34 L140,34 L140,100 L56,100 L56,52",
        label: { text: "Arrow", at: [150, 150] },
      },
    },
    measurement: { name: "test", labels: {} },
  });
}
test.each(names)(
  "missing measurement and channel-side entries stay absent for %s",
  (id) => {
    const map = arrowMap(id);
    expect(refine(map, fontTableMeasurer).edges[id].label!.at).toEqual([
      150, 150,
    ]);
    const nodes = { a: [0, 0, 60, 36], b: [120, 0, 60, 36] } as const;
    const result = {
      nodes,
      lanes: {},
      edges: {
        [id]: {
          points: [
            [60, 18],
            [120, 18],
          ] as const,
        },
      },
    };
    const graph = {
      direction: "right" as const,
      nodes: [],
      lanes: [],
      edges: [{ id, from: "a", to: "b" }],
    };
    expect(channelInput(graph, result, nodes)?.edges[0].from.sides).toEqual([
      "right",
    ]);
    expect(
      channelInput(graph, result, nodes, {
        [id]: { from: "bottom", to: "top" },
      })?.edges[0].from.sides,
    ).toEqual(["bottom"]);
  },
);
test("SSR ignores inherited measurement overrides supplied by user code", () => {
  const map = arrowMap("ordinary");
  map.measurement!.labels = Object.create({
    ordinary: {
      width: 10,
      height: 10,
      wrap: { lines: ["Inherited"], lineHeight: 10 },
    },
  });
  expect(renderArrowLabel(map, "ordinary")).toBe("Arrow");
  map.measurement!.labels.ordinary = {
    width: 10,
    height: 10,
    wrap: { lines: ["Own"], lineHeight: 10 },
  };
  expect(renderArrowLabel(map, "ordinary")).toContain("Own");
});

test("browser playback ignores inherited measured line breaks and keeps own ones", () => {
  const map = arrowMap("ordinary");
  const wrapped = {
    width: 10,
    height: 10,
    wrap: { lines: ["Inherited"], lineHeight: 10 },
  };
  map.measurement!.labels = Object.create({ ordinary: wrapped });
  const label = {
    dataset: { edge: "ordinary" },
    textContent: "",
    children: [] as { textContent: string }[],
    getComputedTextLength: () => 10,
    replaceChildren(...children: { textContent: string }[]) {
      this.children = children;
    },
  };
  const svg = {
    setAttribute() {},
    getBoundingClientRect: () => ({ width: 300 }),
    querySelectorAll: (selector: string) =>
      selector === ".etext" ? [label] : [],
  };
  const root = {
    hasAttribute: () => false,
    querySelector: () => svg,
    style: { setProperty() {} },
    ownerDocument: {
      defaultView: { getComputedStyle: () => ({ fontSize: "16" }) },
      createElementNS: () => ({ setAttribute() {}, textContent: "" }),
    },
  };
  vi.stubGlobal("getComputedStyle", () => ({ fontSize: "16" }));
  try {
    sizeLabels(root as unknown as HTMLElement, map, {} as Geometry);
    expect(label.textContent).toBe("Arrow");
    expect(label.children).toEqual([]);
    map.measurement!.labels.ordinary = {
      ...wrapped,
      wrap: { lines: ["Own"], lineHeight: 10 },
    };
    sizeLabels(root as unknown as HTMLElement, map, {} as Geometry);
    expect(label.children.map((child) => child.textContent)).toEqual(["Own"]);
  } finally {
    vi.unstubAllGlobals();
  }
});
