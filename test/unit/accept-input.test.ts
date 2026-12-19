import { expect, test, vi } from "vitest";
import { mount } from "../../src/dom/mount";
import { checkedLoader, NarrowLayout } from "../../src/dom/narrowLayout";
import { resolveInput, readInput } from "../../src/element/input";
import { renderFigure } from "../../src/render/figure";
import { renderSvg } from "../../src/render/svg";
import { resolvedFixture } from "./fixtures/map";

function broken() {
  const map = resolvedFixture();
  map.edges.ab.path = "M0 0,";
  return map;
}

test("mount rejects before reading any host property", () => {
  const reads: PropertyKey[] = [];
  const host = new Proxy({} as HTMLElement, {
    get(_, key) {
      reads.push(key);
    },
  });
  expect(() => mount(host, broken())).toThrow("edges.ab.path:");
  expect(reads).toEqual([]);
});

test("both server entries reject a broken path", () => {
  expect(() => renderFigure(broken())).toThrow("edges.ab.path:");
  expect(() => renderSvg(broken())).toThrow("edges.ab.path:");
});

const host = (src: string | null, text?: string) =>
  ({
    getAttribute: () => src,
    baseURI: "https://example.org/",
    querySelector: () => (text ? { textContent: text } : null),
  }) as unknown as HTMLElement;

const { signal } = new AbortController();

test("inline, assigned and fetched JSON fail before display", async () => {
  const data = JSON.stringify(broken());
  vi.stubGlobal("fetch", async () => new Response(data));
  try {
    const inputs = [
      readInput(host(null), broken(), signal),
      readInput(host(null, data), undefined, signal),
      readInput(host("map.json"), undefined, signal),
    ];
    for (const input of inputs)
      await expect(resolveInput(await input)).rejects.toThrow("edges.ab.path:");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("the response cap counts bytes, even with no content length", async () => {
  const json = '"é"'.padEnd(1_999_999);
  let data = json;
  vi.stubGlobal("fetch", async () => new Response(data));
  try {
    const read = () => readInput(host("map.json"), undefined, signal);
    await expect(read()).resolves.toBe("é");
    data += " ";
    await expect(read()).rejects.toThrow("$: fetched JSON exceeds 2 MB");
  } finally {
    vi.unstubAllGlobals();
  }
});

const source = {
  format: 3,
  id: "sample",
  title: "Title",
  layers: { l: { label: "Layer" } },
  nodes: { a: { label: "A", layer: "l" } },
  scenarios: [
    { id: "s", label: "S", steps: [{ id: "x", title: "X", text: "" }] },
  ],
};

test("callback cannot change the reference by mutating its input", async () => {
  await expect(
    resolveInput(source, async (map) => {
      map.nodes.a.label = "B";
      return {
        ...map,
        viewBox: [20, 20],
        nodes: { a: { ...map.nodes.a, box: [0, 0, 20, 20] } },
        lanes: {},
        frames: {},
        edges: {},
        scenarios: map.scenarios.map((s) => ({ ...s, repeatBadges: [] })),
      };
    }),
  ).rejects.toThrow("nodes.a.label:");
  expect(source.nodes.a.label).toBe("A");
});

test("callback output must also have valid paths", async () => {
  await expect(resolveInput(source, async () => broken())).rejects.toThrow(
    "edges.ab.path:",
  );
});

test("a malformed narrow result reports maperror before caching", async () => {
  const target = new EventTarget();
  const failure = new Promise<Error>((resolve) =>
    target.addEventListener("maperror", (e) =>
      resolve((e as CustomEvent<Error>).detail),
    ),
  );
  const ready = vi.fn();
  const cache = new NarrowLayout(
    checkedLoader(async () => broken(), resolvedFixture()),
    signal,
    ready,
    target,
  );
  cache.get(30);
  expect((await failure).message).toContain("edges.ab.path:");
  expect(cache.get(30)).toBeUndefined();
  expect(ready).not.toHaveBeenCalled();
});

test("a narrow callback can move labels but cannot rewrite them", async () => {
  const map = resolvedFixture();
  map.edges.ab.label = { text: "A", at: [0, 0] };
  const load = checkedLoader(async () => map, map);
  map.edges.ab.label.at = [1, 2];
  await expect(load(39, signal)).resolves.toEqual(map);
  map.edges.ab.label.text = "B";
  await expect(load(30, signal)).rejects.toThrow("edges.ab.label.text:");
});
