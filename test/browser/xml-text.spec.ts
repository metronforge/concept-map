import { expect, test } from "@playwright/test";
import {
  derive,
  renderFigure,
  renderSvg,
  ResolvedMapSchema,
} from "../../src/index";

test("server SVG and live scenario updates keep the same valid text", async ({
  page,
}) => {
  const map = ResolvedMapSchema.parse({
    format: 3,
    id: "xml",
    title: "XML \uFFFF",
    viewBox: [360, 140],
    layers: { main: { label: "Main" } },
    kinds: { start: { label: "Start", shape: "initial" } },
    nodes: {
      a: { label: "First", layer: "main", box: [10, 30, 110, 46] },
      b: {
        label: "Start",
        layer: "main",
        kind: "start",
        box: [300, 46, 16, 16],
      },
    },
    edges: {
      go: {
        from: "a",
        to: "b",
        path: "M120 54 L300 54",
        label: { text: "Go\u000C😀", at: [190, 40] },
      },
    },
    scenarios: [
      {
        id: "first",
        label: "First",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b"],
            edges: ["go"],
          },
        ],
      },
      {
        id: "second",
        label: "Second",
        nodeLabels: { a: "Second\u0000😀", b: "Start\uD800" },
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b"],
            edges: ["go"],
          },
        ],
      },
    ],
  });
  const expected = renderSvg(map, {
    frame: derive(map, { scenario: 1, step: 0, mode: "step" }),
  });
  await page.goto("/integration/");
  const texts = await page.evaluate(
    async ({ map, markup, expected }) => {
      const { mount } = await import("/assets/integration.js");
      const host = document.createElement("div");
      host.innerHTML = markup;
      document.body.replaceChildren(host);
      const player = mount(host, map, { reducedMotion: true });
      player.dispatch({ type: "scenario", index: 1 });
      const server = document.createElement("template");
      server.innerHTML = expected;
      const read = (root: ParentNode) => [
        root.querySelector("svg")?.getAttribute("aria-label"),
        root.querySelector('[data-node="a"] text')?.textContent,
        root.querySelector('[data-node="b"]')?.getAttribute("aria-label"),
        root.querySelector(".etext")?.textContent,
      ];
      return { server: read(server.content), live: read(host) };
    },
    { map, markup: renderFigure(map), expected },
  );
  expect(texts.server).toEqual(["XML �", "Second�😀", "Start�", "Go�😀"]);
  expect(texts.live).toEqual(texts.server);
});
