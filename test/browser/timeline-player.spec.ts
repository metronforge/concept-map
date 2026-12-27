import { test, expect } from "@playwright/test";
import { resolvedFixture } from "../unit/fixtures/map.js";
import { renderSvg } from "../../src/index.js";
import { timeline } from "../../src/timeline/index.js";

test("show draws the same SVG as the server at seeks in both modes", async ({
  page,
}) => {
  const map = resolvedFixture();
  map.scenarios[0].flow!.at(-1)!.fail = true;
  for (const view of ["step", "all"] as const) {
    const line = timeline(map, { view });
    const times = [
      line.duration,
      0,
      line.steps.at(-1)!.start + 250,
      line.duration - 1,
    ];
    await page.goto("/integration/");
    const samples = times.map((time) => ({
      time,
      svg: renderSvg(map, { moment: line.at(time) }),
    }));
    const differences = await page.evaluate(
      async ({ map, view, samples }) => {
        const { mount, timeline } = await import("/assets/integration.js");
        const player = mount(document.querySelector("#browser"), map, {
          reducedMotion: false,
        });
        const line = timeline(map, { view });
        const normalize = (root: SVGSVGElement) =>
          [root, ...root.querySelectorAll("*")].map((el) => [
            el.localName,
            Array.from(el.attributes, ({ name, value }) => [
              name,
              name === "class"
                ? value.split(" ").sort().join(" ")
                : name === "marker-end" ||
                    (el.localName === "marker" && name === "id")
                  ? "arrow"
                  : value,
            ])
              .filter(
                ([name]) =>
                  !(el === root && (name === "width" || name === "xmlns")) &&
                  !(name === "y" && el.matches(".node > text")),
              )
              .sort(),
            el.children.length ? "" : el.textContent,
          ]);
        return samples.flatMap(({ time, svg }) => {
          player.show(line, time);
          const template = document.createElement("template");
          template.innerHTML = svg;
          const server = normalize(template.content.querySelector("svg")!);
          const browser = normalize(player.root.querySelector("svg")!);
          return server.flatMap((node, i) =>
            JSON.stringify(node) === JSON.stringify(browser[i])
              ? []
              : [{ time, node, actual: browser[i] }],
          );
        });
      },
      { map, view, samples },
    );
    expect(differences).toEqual([]);
  }
});

test("follow reads a host clock once per frame and yields to the reader", async ({
  page,
}) => {
  await page.goto("/integration/");
  const {
    states,
    writes,
    before,
    after,
    stillActive,
    error,
    stoppedAtChange,
    replacements,
  } = await page.evaluate(async (map) => {
    const { mount, timeline } = await import("/assets/integration.js");
    const player = mount(document.querySelector("#browser"), map);
    const line = timeline(map);
    const frame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await document.fonts.ready;
    await frame();
    await frame();
    let time = 0;
    let reads = 0;
    const states: number[] = [];
    const stoppedAtChange: boolean[] = [];
    const handle = player.follow(line, () => {
      reads++;
      return time;
    });
    player.root.addEventListener("mapchange", () => {
      states.push(player.state.step);
      stoppedAtChange.push(!handle.active);
    });
    await frame();
    time = line.duration + 1000;
    await frame();
    time = 10;
    await frame();
    let writes = 0;
    const observer = new MutationObserver((records) => {
      writes += records.length;
    });
    observer.observe(player.root, {
      subtree: true,
      attributes: true,
      childList: true,
      characterData: true,
    });
    const before = reads;
    await frame();
    await frame();
    const after = reads;
    observer.disconnect();
    player.root.querySelector('[data-role="next"]').click();
    const stillActive = handle.active;
    const a = player.follow(line, () => 0);
    const b = player.follow(line, () => 10);
    player.show(line, 0);
    const c = player.follow(line, () => {
      throw new Error("clock lost");
    });
    const error = await new Promise<string>((resolve) => {
      player.root.addEventListener(
        "maperror",
        (event) => resolve((event as CustomEvent).detail.message),
        { once: true },
      );
    });
    const d = player.follow(line, () => 0);
    player.destroy();
    return {
      states,
      writes,
      before,
      after,
      stillActive,
      error,
      stoppedAtChange,
      replacements: [a.active, b.active, c.active, d.active],
    };
  }, resolvedFixture());
  expect(states.slice(0, 3)).toEqual([1, 0, 1]);
  expect(stoppedAtChange.slice(0, 3)).toEqual([false, false, true]);
  expect(after - before).toBe(2);
  expect(writes).toBe(0);
  expect(stillActive).toBe(false);
  expect(error).toBe("clock lost");
  expect(replacements).toEqual([false, false, false, false]);
});
