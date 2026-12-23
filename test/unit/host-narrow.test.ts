import { afterAll, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { SourceMapSchema, type SourceMap } from "../../src/schema";
import { resolveInput } from "../../src/element/input";
import { checkedLoader } from "../../src/dom/narrowLayout";
import { mount } from "../../src/dom/mount";

vi.mock("../../src/dom/mount.js", () => ({ mount: vi.fn() }));
vi.stubGlobal(
  "HTMLElement",
  class extends EventTarget {
    isConnected = true;
    getAttribute() {
      return null;
    }
    hasAttribute() {
      return false;
    }
    setAttribute() {}
    removeAttribute() {}
    querySelector() {
      return null;
    }
  },
);
vi.stubGlobal(
  "MutationObserver",
  class {
    observe() {}
    disconnect() {}
  },
);
afterAll(() => vi.unstubAllGlobals());
const { ConceptMapElement } = await import("../../src/element/element.js");
const source = SourceMapSchema.parse(
  JSON.parse(readFileSync("examples/gcd/map.json", "utf8")),
);
const wide = await layout(source, dagreEngine);

test("the host gets its own source per width, with the request signal", async () => {
  const narrow = vi.fn(
    async (copy: SourceMap, width: number, signal: AbortSignal) => {
      expect(copy).toEqual(source);
      expect(copy.nodes).not.toBe(source.nodes);
      copy.nodes.input.label = "changed";
      return undefined;
    },
  );
  const result = await resolveInput(
    source,
    async (copy) => {
      copy.nodes.input.label = "wide";
      return wide;
    },
    "invalid",
    undefined,
    narrow,
  );
  for (const width of [22, 23]) {
    const { signal } = new AbortController();
    expect(await result.narrowLayout!(width, signal)).toBeUndefined();
    expect(narrow).toHaveBeenLastCalledWith(expect.anything(), width, signal);
  }
  expect(source.nodes.input.label).toBe("Input a, b");
});

test("wide-only, resolved and built-in inputs never use the host width callback", async () => {
  const unused = vi.fn();
  expect(
    (await resolveInput(source, async () => wide)).narrowLayout,
  ).toBeUndefined();
  expect(
    (await resolveInput(wide, async () => wide, null, undefined, unused))
      .narrowLayout,
  ).toBeUndefined();
  const engine = await resolveInput(
    source,
    undefined,
    "dagre",
    undefined,
    unused,
  );
  await engine.narrowLayout!(40, new AbortController().signal);
  expect(unused).not.toHaveBeenCalled();
});

test.each([true, false])(
  "one load for two properties, before upgrade: %s",
  async (predefined) => {
    vi.mocked(mount).mockClear();
    const el = new ConceptMapElement();
    const layout = vi.fn(async () => wide);
    const narrowLayout = vi.fn(async () => ({ ...wide, title: "changed" }));
    el.map = source;
    if (predefined) {
      for (const [key, value] of Object.entries({ layout, narrowLayout }))
        Object.defineProperty(el, key, { value, configurable: true });
      el.connectedCallback();
      expect(Object.hasOwn(el, "narrowLayout")).toBe(false);
    } else {
      el.connectedCallback();
      el.layout = layout;
      el.narrowLayout = narrowLayout;
    }
    await el.ready;
    expect(layout).toHaveBeenCalledTimes(1);
    expect(mount).toHaveBeenCalledTimes(1);
    const load = vi.mocked(mount).mock.calls[0][2]!.narrowLayout!;
    const signal = new AbortController().signal;
    await expect(checkedLoader(load, wide)(22, signal)).rejects.toThrow(
      "title: layout changed map content",
    );
    expect(narrowLayout).toHaveBeenCalledExactlyOnceWith(source, 22, signal);
    el.narrowLayout = undefined;
    await el.ready;
    expect(layout).toHaveBeenCalledTimes(2);
    expect(vi.mocked(mount).mock.calls[1][2]?.narrowLayout).toBeUndefined();
  },
);
