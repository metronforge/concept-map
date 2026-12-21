import { expect, test, vi } from "vitest";
import { updateDrawing } from "../../src/dom/drawing.js";
import { mount } from "../../src/dom/mount.js";
import { renderFigure } from "../../src/render/figure.js";
import { crossing } from "./fixtures/crossing.js";

// Exercise the real mount and geometry writes without starting playback in Node.
vi.mock("../../src/dom/player.js", () => ({
  MapPlayer: class {
    destroy() {}
  },
}));

function host(markup?: string) {
  const script = markup?.match(/<script ([^>]*)>(.*?)<\/script>/s);
  const data = {
    textContent: script?.[2],
    getAttribute(name: string) {
      const attr = script?.[1].match(new RegExp(`\\b${name}(?:="([^"]*)")?`));
      return attr ? (attr[1] ?? "") : null;
    },
  };
  const figure = {
    id: "",
    querySelector: (selector: string) =>
      selector === ":scope > script[data-map-data]" ? data : null,
  };
  const write = vi.fn();
  const element = {
    matches: () => false,
    querySelector: () => (markup ? figure : null),
    firstElementChild: figure,
    set innerHTML(html: string) {
      write(html);
    },
  } as unknown as HTMLElement;
  return { element, figure, write };
}

const arc = "M110 20 H126 A4 4 0 0 1 134 20 H150";

test.each([undefined, true, false])(
  "a new mount with lineJumps=%s draws the requested path",
  (lineJumps) => {
    const map = crossing();
    const { element, write } = host();
    if (lineJumps === undefined) mount(element, map);
    else mount(element, map, { lineJumps });
    const path = lineJumps === false ? map.edges.ab.path : arc;
    expect(write).toHaveBeenCalledWith(
      expect.stringContaining(`<path d="${path}"`),
    );
  },
);

test.each([
  ["on", true],
  ["off", false],
  ["bare", true],
  ["missing", true],
] as const)(
  "mount and resize preserve the server figure when the marker is %s",
  (marker, enabled) => {
    const map = crossing();
    let markup = renderFigure(map, { lineJumps: enabled });
    if (marker === "bare" || marker === "missing")
      markup = markup.replace(
        ' data-map-line-jumps="on"',
        marker === "bare" ? " data-map-line-jumps" : "",
      );
    const { element, figure, write } = host(markup);
    mount(element, map);
    mount(element, map, { lineJumps: enabled });
    expect(write).not.toHaveBeenCalled();

    const path = { getAttribute: () => null, setAttribute: vi.fn() };
    const edge = { dataset: { edge: "ab" }, querySelector: () => path };
    const svg = {
      ...path,
      closest: () => figure,
      querySelectorAll: (selector: string) =>
        selector === "g.edge[data-edge]" ? [edge] : [],
    } as unknown as SVGSVGElement;
    updateDrawing(svg, map);
    expect(path.setAttribute).toHaveBeenCalledWith(
      "d",
      enabled ? arc : map.edges.ab.path,
    );

    mount(element, map, { lineJumps: !enabled });
    expect(write).toHaveBeenCalledWith(
      renderFigure(map, { lineJumps: !enabled }),
    );
  },
);
