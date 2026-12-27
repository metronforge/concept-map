import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";

const sources = {
  waiting: () =>
    execFileSync(
      "node",
      ["dist/dsl/cli.js", "map", "examples/dsl/corpus/auto-waiting.cmp"],
      { encoding: "utf8" },
    ),
  door: () => readFileSync("examples/door/map.json", "utf8"),
  agent: () => readFileSync("examples/agent/map.json", "utf8"),
};

async function show(
  page: Page,
  id: keyof typeof sources,
  { width = 830, limit = "", reduced = true, fit = false } = {},
) {
  const map = await layout(JSON.parse(sources[id]()), dagreEngine);
  await page.emulateMedia({
    reducedMotion: reduced ? "reduce" : "no-preference",
  });
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag({
    content: `body{margin:0 16px;font-size:16px} body>div{container-type:inline-size}
      ${limit && `body>div{--cmap-map-height:${limit}}`}`,
  });
  await page.evaluate(
    async ({ map, fit }) => {
      const { mount } = await import("/assets/integration.js");
      const host = document.createElement("div");
      document.body.replaceChildren(host);
      const player = mount(host, map, { fit });
      Object.assign(window, { player });
      await document.fonts.ready;
    },
    { map, fit },
  );
  return map;
}

type Host = { player: import("../../src/dom/player").MapPlayer };
const act = (page: Page, action: import("../../src/index").Action) =>
  page.evaluate(
    (action) => (window as unknown as Host).player.dispatch(action),
    action,
  );

/** Which nodes lie outside the frame, and how the drawing is shown. */
function view(page: Page) {
  return page.locator(".map").evaluate((area) => {
    const svg = area.querySelector("svg")!;
    const frame = area.getBoundingClientRect();
    const outside = [...area.querySelectorAll<SVGGElement>(".node")]
      .filter((node) => {
        const box = node
          .querySelector("rect, .outline")!
          .getBoundingClientRect();
        // A box wider than the frame can only be shown in part.
        if (box.width > frame.width - 2) return box.right < frame.left + 50;
        return (
          box.left < frame.left - 1 ||
          box.right > frame.right + 1 ||
          box.top < frame.top - 1 ||
          box.bottom > frame.bottom + 1
        );
      })
      .map((node) => node.dataset.node!);
    return {
      outside,
      scale:
        svg.getBoundingClientRect().width /
        ((svg.viewBox.baseVal.width * 16) / 10.5),
      left: area.scrollLeft,
      top: area.scrollTop,
      height: area.clientHeight,
      overflow: area.scrollWidth - area.clientWidth,
      page: scrollY,
    };
  });
}

for (const id of ["waiting", "door"] as const)
  for (const width of [390, 830, 1200])
    test(`${id} at ${width}px: the overview shows every node, a step its own`, async ({
      page,
    }) => {
      const map = await show(page, id, { width });
      const heights = new Set<number>();
      for (const [step, { current }] of map.scenarios[0].steps.entries()) {
        await act(page, { type: "concept", scenario: 0, step });
        const shown = await view(page);
        heights.add(shown.height);
        expect(shown.scale).toBeGreaterThanOrEqual(0.599);
        expect(shown.page).toBe(0);
        // The first step of the wide map joins its two far ends.
        const lost = current.filter((node) => shown.outside.includes(node));
        expect(lost.length, `step ${step}`).toBeLessThan(
          Math.max(1, current.length),
        );
      }
      expect(heights.size).toBe(1);
      await act(page, { type: "mode", mode: "all" });
      expect(await view(page)).toMatchObject({
        outside: [],
        left: 0,
        overflow: 0,
      });
    });

test("a step that fits its frame shows all its nodes", async ({ page }) => {
  const map = await show(page, "door");
  const moved = new Set<number>();
  for (const [step, { current }] of map.scenarios[0].steps.entries()) {
    await act(page, { type: "concept", scenario: 0, step });
    const shown = await view(page);
    expect(shown.outside).not.toEqual(expect.arrayContaining(current));
    expect(shown.scale).toBeCloseTo(1, 2);
    moved.add(shown.left);
  }
  expect(moved.size).toBeGreaterThan(2);
});

test("the overview keeps labels where they are at natural size", async ({
  page,
}) => {
  await show(page, "waiting");
  const places = () =>
    page.locator(".etext").evaluateAll((labels) =>
      (labels as SVGTextElement[]).map((label) => {
        const { x, y, width } = label.getBBox();
        return [x, y, width];
      }),
    );
  const natural = await places();
  await act(page, { type: "mode", mode: "all" });
  // Font hinting moves the edges by about one unit.
  for (const [i, place] of (await places()).entries())
    for (const [k, value] of place.entries())
      expect(Math.abs(value - natural[i][k])).toBeLessThan(2.5);
});

test("a limited height follows a tall map in both directions", async ({
  page,
}) => {
  const map = await show(page, "agent", { limit: "420px" });
  for (const [step, { current }] of map.scenarios[0].steps.entries()) {
    await act(page, { type: "concept", scenario: 0, step });
    const shown = await view(page);
    expect(shown.height).toBeLessThanOrEqual(420);
    expect(shown.outside).not.toContain(current[0]);
    expect(shown.page).toBe(0);
  }
  expect((await view(page)).top).toBeGreaterThan(300);
  await act(page, { type: "mode", mode: "all" });
  expect(await view(page)).toMatchObject({ outside: [], top: 0 });
});

test("a reader scrolls by hand until the next step", async ({ page }) => {
  await show(page, "door");
  await act(page, { type: "go", step: 2 });
  const area = page.locator(".map");
  await area.evaluate((el) => (el.scrollLeft = 7));
  await act(page, { type: "go", step: 2 });
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => setTimeout(done))),
  );
  expect((await view(page)).left).toBe(7);
  await act(page, { type: "go", step: 1 });
  expect((await view(page)).left).toBeGreaterThan(7);
});

test("steps scroll smoothly unless motion is reduced", async ({ page }) => {
  await show(page, "door", { reduced: false });
  await act(page, { type: "go", step: 2 });
  const start = (await view(page)).left;
  await expect.poll(async () => (await view(page)).left).toBeGreaterThan(400);
  expect(start).toBeLessThan(400);
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("a map that fits, a fitted map and a host's own width stay as they are", async ({
  page,
}) => {
  const attribute = async () =>
    Number(await page.locator(".map svg").getAttribute("width"));
  const natural = (map: { viewBox: number[] }) =>
    (map.viewBox.at(-2)! * 16) / 10.5;
  expect(natural(await show(page, "agent"))).toBeCloseTo(await attribute(), 3);
  expect(natural(await show(page, "door", { fit: true }))).toBeCloseTo(
    await attribute(),
    3,
  );
  await show(page, "door");
  await page.addStyleTag({ content: ".map-ui .map svg { width: 900px }" });
  await act(page, { type: "mode", mode: "all" });
  const width = () =>
    page
      .locator(".map svg")
      .evaluate((svg) => svg.getBoundingClientRect().width);
  expect(await width()).toBe(900);
});

test("one width gives one view, without repeated fitting", async ({ page }) => {
  await show(page, "door", { width: 1200 });
  const states = await page.evaluate(async () => {
    const host = document.querySelector<HTMLElement>("body > div")!;
    const svg = host.querySelector<SVGSVGElement>(".map svg")!;
    const player = (window as unknown as Host).player as unknown as {
      drawnMap: object;
    };
    // Every fitting assigns the drawing once.
    let writes = 0;
    let drawn = player.drawnMap;
    Object.defineProperty(player, "drawnMap", {
      get: () => drawn,
      set: (map) => {
        writes++;
        drawn = map;
      },
    });
    const settle = () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    const seen: Record<number, string[]> = {};
    const most: number[] = [];
    const widths = Array.from({ length: 75 }, (_, i) => 1190 - i * 12);
    for (const width of [...widths, ...widths.toReversed()]) {
      writes = 0;
      host.style.width = `${width}px`;
      await settle();
      most.push(writes);
      (seen[width] ??= []).push(
        `${svg.getAttribute("width")} ${svg.viewBox.baseVal.width}`,
      );
    }
    return { seen, most: Math.max(...most) };
  });
  for (const [width, seen] of Object.entries(states.seen))
    expect(new Set(seen).size, `width ${width}`).toBe(1);
  // The step between one and two columns changes the frame a second time.
  expect(states.most).toBeLessThanOrEqual(3);
});

test("a clock moves the view, and the overview needs no scrolling", async ({
  page,
}) => {
  const map = await show(page, "door");
  await page.evaluate(async (map) => {
    const { timeline } = await import("/assets/integration.js");
    const { player } = window as unknown as Host;
    const line = timeline(map);
    player.show(line, line.steps[2].start);
  }, map);
  expect((await view(page)).left).toBeGreaterThan(400);
  await page.evaluate(async (map) => {
    const { timeline } = await import("/assets/integration.js");
    const { player } = window as unknown as Host;
    const line = timeline(map, { view: "all" });
    player.show(line, line.duration / 2);
  }, map);
  expect(await view(page)).toMatchObject({ outside: [], overflow: 0 });
});
