import { expect, type Page } from "@playwright/test";
import type { ResolvedMap } from "../../../src/schema";

/** Read the SVG actually shown, independently of the player's presentation choice. */
export async function inspectPresentations(page: Page, maps: ResolvedMap[]) {
  return (await inspectPresentationReports(page, maps)).errors;
}

/** Retain the full check and selected presentation for each visited state. */
export async function inspectPresentationReports(
  page: Page,
  maps: ResolvedMap[],
) {
  return page.evaluate(async (maps) => {
    const { mount, check, domMeasurer, describeDefects } =
      await import("/assets/integration.js");
    const errors: string[] = [];
    const states: {
      id: string;
      scenario: number;
      step: number | string;
      presentation: string;
      hard: number;
      defects: string[];
      lineBoxDefects: string[][];
      shared: string[][];
    }[] = [];
    for (const original of maps) {
      document.body.replaceChildren();
      const host = document.createElement("div");
      host.style.containerType = "inline-size";
      document.body.append(host);
      const player = mount(host, original, { reducedMotion: true });
      player.root.style.margin = "0";
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      for (const [scenario, story] of original.scenarios.entries()) {
        player.dispatch({ type: "mode", mode: "step" });
        player.dispatch({ type: "scenario", index: scenario });
        for (const step of [...story.steps.keys(), "all"]) {
          player.dispatch(
            step === "all"
              ? { type: "mode", mode: "all" }
              : { type: "go", step },
          );
          const name = `${original.id}:${scenario}:${step}`;
          const drawn = structuredClone(player.map);
          for (const label of player.root.querySelectorAll(".etext")) {
            const css = getComputedStyle(label);
            if (
              css.visibility === "hidden" ||
              css.display === "none" ||
              css.opacity === "0"
            )
              delete drawn.edges[label.dataset.edge].label;
          }
          const report = check(original, drawn, {
            measureLabel: domMeasurer(player.root),
          });
          const defects = [
            ...report.labels.labels,
            ...report.labels.lines,
            ...report.labels.boxes,
            ...report.steps.labels,
          ].filter((c) => c.band === "defect");
          if (defects.length)
            errors.push(`${name}: ${JSON.stringify(defects)}`);
          for (const field of ["nodes", "lanes", "frames", "viewBox"])
            if (
              JSON.stringify(player.map[field]) !==
              JSON.stringify(original[field])
            )
              errors.push(`${name}: changed ${field}`);
          for (const [id, edge] of Object.entries(original.edges))
            if (player.map.edges[id].path !== edge.path)
              errors.push(`${name}: changed path ${id}`);
          const hidden =
            player.root
              .querySelector("[data-map-edge-labels]")
              .getAttribute("aria-hidden") === "true";
          states.push({
            id: original.id,
            scenario,
            step,
            presentation: hidden ? "panel" : "wide",
            hard: report.hard,
            defects: describeDefects(report),
            lineBoxDefects: report.lines.boxes
              .filter((contact) => contact.band === "defect")
              .map(({ a, b }) => [a, b].sort())
              .sort(),
            shared: report.lines.shared.map(({ a, b }) => [a, b]),
          });
          const rows = [...player.root.querySelectorAll(".arrow-labels li")];
          if (hidden) {
            const expected = story.steps.flatMap((s, i) =>
              step === "all" || step === i
                ? s.edges.flatMap((id) =>
                    original.edges[id].label?.text
                      ? [{ step: i + 1, text: original.edges[id].label.text }]
                      : [],
                  )
                : [],
            );
            const actual = rows.map((row) => ({
              step: Number(row.querySelector(".n").textContent),
              text: row.querySelector(".label").textContent,
            }));
            // Fixtures' arrow labels are plain text; rich marks have their own browser case.
            if (JSON.stringify(actual) !== JSON.stringify(expected))
              errors.push(`${name}: panel order/content`);
          } else if (rows.length) errors.push(`${name}: duplicate labels`);
          const svg = player.root.querySelector<SVGSVGElement>(".map svg")!;
          const font = parseFloat(getComputedStyle(player.root).fontSize);
          const box = svg.getBoundingClientRect();
          // A drawing larger than its frame is shown smaller: in a step as
          // far as its text stays readable, in the overview as far as needed.
          const view = box.width / ((svg.viewBox.baseVal.width * font) / 10.5);
          if (view > 1.001 || (step !== "all" && view < 0.599))
            errors.push(`${name}: shown at ${view} of its natural size`);
          for (const label of svg.querySelectorAll("text")) {
            let units = 10.5;
            if (label.closest(".node"))
              units = label.matches(".tag") ? 9.5 : 12.5;
            const size =
              parseFloat(getComputedStyle(label).fontSize) *
              svg.getScreenCTM()!.a;
            if (Math.abs(size - (view * font * units) / 10.5) > 1)
              errors.push(`${name}: ${units}-unit text at ${size}px`);
          }
          const area = svg.parentElement!;
          if (
            getComputedStyle(area).overflowX !== "auto" ||
            getComputedStyle(player.root).overflowX !== "visible"
          )
            errors.push(`${name}: map area does not scroll`);
          const start = area.getBoundingClientRect().left - area.scrollLeft;
          if (
            box.left < start - 1 ||
            box.right > start + area.clientLeft + area.scrollWidth + 1
          )
            errors.push(`${name}: map area cannot reach drawing`);
          if (document.scrollingElement!.scrollWidth > innerWidth)
            errors.push(`${name}: drawing widens the page`);
        }
      }
      player.destroy();
    }
    return { errors, states };
  }, maps);
}

function pageSize(page: Page) {
  return page.locator(".map svg").evaluate(async (element) => {
    // The player refits the drawing in the frame after a change of size.
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    const svg = element as SVGSVGElement;
    const box = svg.getBoundingClientRect();
    const figure = svg.closest(".map-ui")!;
    const font = parseFloat(getComputedStyle(figure).fontSize);
    const area = svg.parentElement!;
    const parent = area.getBoundingClientRect();
    const scale = svg.getScreenCTM()!.a;
    return {
      font,
      text: [...svg.querySelectorAll("text")].map((label) => ({
        units: label.matches(".node .tag")
          ? 9.5
          : label.closest(".node")
            ? 12.5
            : 10.5,
        arrow: label.matches(".etext"),
        size: parseFloat(getComputedStyle(label).fontSize) * scale,
      })),
      attr: Number(svg.getAttribute("width")),
      inline: svg.getAttribute("style"),
      centered: Math.abs(
        (box.left + box.right - parent.left - parent.right) / 2,
      ),
      width: box.width,
      natural: (svg.viewBox.baseVal.width * font) / 10.5,
      narrow: svg.hasAttribute("font-size"),
      overview: !!figure.querySelector(
        '[data-mode="all"][aria-pressed="true"]',
      ),
      overflow: [svg.parentElement!, figure].map(
        (el) => getComputedStyle(el).overflowX,
      ),
      // The drawing's right edge and the end of the scrolling content.
      right: box.right - parent.left + area.scrollLeft,
      reach: area.clientLeft + area.scrollWidth,
      viewport: innerWidth,
      page: document.scrollingElement!.scrollWidth,
    };
  });
}

/** Check real screen units and scrolling in the map area, also before hydration. */
export async function expectPageSize(page: Page) {
  const actual = await pageSize(page);
  expect(actual.text.length).toBeGreaterThan(0);
  // A drawing larger than its frame is shown smaller, its text with it.
  const view = actual.narrow ? 1 : actual.width / actual.natural;
  expect(view).toBeLessThanOrEqual(1.001);
  if (!actual.overview) expect(view).toBeGreaterThanOrEqual(0.599);
  const scale = (view * actual.font) / 10.5;
  for (const { size, units } of actual.text)
    expect(Math.abs(size - scale * units)).toBeLessThanOrEqual(1);
  expect(actual.overflow).toEqual(["auto", "visible"]);
  expect(actual.reach + 1).toBeGreaterThanOrEqual(actual.right);
  expect(actual.page).toBeLessThanOrEqual(actual.viewport);
  return actual;
}
