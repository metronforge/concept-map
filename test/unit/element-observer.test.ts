import { afterAll, beforeEach, expect, test, vi } from "vitest";

// Node has no DOM. Keep the element lifecycle real; substitute its browser ports.
vi.mock("../../src/dom/mount.js", () => ({ mount: vi.fn() }));
vi.mock("../../src/element/input.js", () => ({
  readInput: vi.fn(),
  resolveInput: vi.fn(),
}));
class Host extends EventTarget {
  isConnected = true;
  attributes = new Map<string, string>();
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string) {
    return this.attributes.has(name);
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  removeAttribute(name: string) {
    this.attributes.delete(name);
  }
}
class Observer {
  static latest: Observer;
  watching = false;
  constructor() {
    Observer.latest = this;
  }
  observe() {
    this.watching = true;
  }
  disconnect() {
    this.watching = false;
  }
}
vi.stubGlobal("HTMLElement", Host);
vi.stubGlobal("MutationObserver", Observer);
const { ConceptMapElement } = await import("../../src/element/element.js");
const { mount } = await import("../../src/dom/mount.js");
const { readInput, resolveInput } = await import("../../src/element/input.js");
const { resolvedFixture } = await import("./fixtures/map.js");

beforeEach(() => {
  vi.resetAllMocks();
  const map = resolvedFixture();
  vi.mocked(readInput).mockResolvedValue(map);
  vi.mocked(resolveInput).mockResolvedValue({ map });
});
afterAll(() => vi.unstubAllGlobals());

test("only line-jumps=off disables jumps, including after attribute changes", async () => {
  const element = new ConceptMapElement();
  expect(ConceptMapElement.observedAttributes).toContain("line-jumps");
  element.connectedCallback();
  await element.ready;
  for (const value of ["off", "", "false", "off", null]) {
    if (value === null) element.removeAttribute("line-jumps");
    else element.setAttribute("line-jumps", value);
    element.attributeChangedCallback();
    await element.ready;
  }
  expect(
    vi.mocked(mount).mock.calls.map(([, , options]) => options?.lineJumps),
  ).toEqual([true, false, true, true, false, true]);
});

// Removing the failure-path restoration must break this test.
test("mount failure restores observation before reporting the error", async () => {
  const element = new ConceptMapElement();
  const error = new Error("mount failed");
  vi.mocked(mount).mockImplementation(() => {
    expect(Observer.latest.watching).toBe(false);
    throw error;
  });
  let observingAtError = false;
  element.addEventListener("maperror", () => {
    observingAtError = Observer.latest.watching;
  });
  element.connectedCallback();
  await expect(element.ready).rejects.toBe(error);
  expect(observingAtError).toBe(true);
  expect(element.hasAttribute("aria-busy")).toBe(false);
});

test("disconnect during a failed mount does not restore observation", async () => {
  const element = new ConceptMapElement();
  vi.mocked(mount).mockImplementation(() => {
    Object.assign(element, { isConnected: false });
    element.disconnectedCallback();
    throw new Error("disconnected mount");
  });
  element.connectedCallback();
  await element.ready;
  expect(Observer.latest.watching).toBe(false);
});

test.each(["success", "failure"])(
  "a superseded mount leaves restoration to the newer load's %s",
  async (outcome) => {
    const element = new ConceptMapElement();
    vi.mocked(mount).mockImplementationOnce(() => {
      element.map = resolvedFixture();
      throw new Error("superseded mount");
    });
    const error = new Error("replacement input failed");
    let finish: () => void;
    vi.mocked(readInput)
      .mockResolvedValueOnce(resolvedFixture())
      .mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = () =>
              outcome === "success"
                ? resolve(resolvedFixture())
                : reject(error);
          }),
      );
    element.connectedCallback();
    const stale = element.ready;
    await stale;
    expect(Observer.latest.watching).toBe(false);
    finish!();
    if (outcome === "success") await element.ready;
    else await expect(element.ready).rejects.toBe(error);
    expect(Observer.latest.watching).toBe(true);
  },
);
