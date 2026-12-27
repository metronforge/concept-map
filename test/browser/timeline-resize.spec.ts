import { test, expect } from "@playwright/test";
import { candidateMaps, spacedLabels } from "./candidate-maps.js";

test("the same moment is drawn at its new position after a narrow layout", async ({
  page,
}) => {
  await page.goto("/integration/");
  await page.addStyleTag({ path: "css/concept-map.css" });
  await page.addStyleTag(spacedLabels);
  const result = await page.evaluate(async ({ wide, narrow }) => {
    const { mount, timeline } = await import("/assets/integration.js");
    const host = document.querySelector<HTMLElement>("#browser")!;
    host.style.containerType = "inline-size";
    host.style.width = "2000px";
    const player = mount(host, wide, {
      narrowLayout: async () => narrow,
      reducedMotion: false,
    });
    player.root.style.margin = "0";
    player.root.style.display = "block";
    const line = timeline(wide, { view: "all" });
    const token = player.root.querySelector(".token");
    const point = () => [
      Number(token.getAttribute("cx")),
      Number(token.getAttribute("cy")),
    ];
    const frame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await document.fonts.ready;
    await frame();
    const time = 10;
    player.show(line, time);
    const original = point();
    host.style.width = "390px";
    for (let i = 0; i < 40 && point().join() === original.join(); i++)
      await frame();
    const moment = line.at(time, player.map);
    return {
      original,
      actual: point(),
      expected: [moment.dot.x, moment.dot.y],
      state: player.state,
      expectedState: moment.state,
    };
  }, candidateMaps());
  expect(result.actual).not.toEqual(result.original);
  expect(result.actual).toEqual(result.expected);
  expect(result.state).toEqual(result.expectedState);
});

test("reduced motion uses the audio element's clock without displaying a dot", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/integration/");
  const result = await page.evaluate(async () => {
    const { mount, timeline, cues } = await import("/assets/integration.js");
    const map = JSON.parse(
      document.querySelector("#server [data-map-data]")!.textContent!,
    );
    const player = mount(document.querySelector("#browser"), map);
    const line = timeline(map, { view: "all" });
    const url = URL.createObjectURL(cues(line));
    const audio = new Audio(url);
    await new Promise<void>((resolve) =>
      audio.addEventListener("loadedmetadata", () => resolve(), { once: true }),
    );
    audio.currentTime = audio.duration;
    await new Promise<void>((resolve) =>
      audio.addEventListener("seeked", () => resolve(), { once: true }),
    );
    URL.revokeObjectURL(url);
    const handle = player.follow(line, () => audio.currentTime * 1000);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
    const final = line.at(line.duration);
    const visible = player.root
      .querySelector(".token")
      .getAttribute("visibility");
    const trail = [...player.root.querySelectorAll(".edge.trail")].map(
      (el) => el.dataset.edge,
    );
    window.dispatchEvent(new Event("pagehide"));
    return {
      visible,
      trail: trail.sort(),
      expected: final.trail.sort(),
      stopped: !handle.active,
    };
  });
  expect(result).toMatchObject({
    visible: "hidden",
    trail: result.expected,
    stopped: true,
  });
});
