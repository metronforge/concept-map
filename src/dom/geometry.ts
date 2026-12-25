import { viewport, iconSlot } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import {
  labelMinimum,
  naturalMapWidth,
  fitNodeLabels,
  fitEdgeLabel,
  wrappedLines,
} from "../model/labels.js";
export interface Geometry {
  pathLength(edge: string): number;
  pointAt(edge: string, t: number): [number, number];
  textBox(el: SVGGraphicsElement): {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}
export function geometry(svg: SVGSVGElement): Geometry {
  const path = (edge: string) =>
    svg.querySelector<SVGPathElement>(`g.edge[data-edge="${edge}"] path`)!;
  return {
    pathLength: (edge) => path(edge).getTotalLength(),
    pointAt(edge, t) {
      const p = path(edge),
        at = p.getPointAtLength(p.getTotalLength() * t);
      return [at.x, at.y];
    },
    textBox: (el) => el.getBBox(),
  };
}
function sizeMap(root: HTMLElement, svg: SVGSVGElement, viewBoxWidth: number) {
  const fontSize = parseFloat(
    root.ownerDocument.defaultView!.getComputedStyle(root).fontSize,
  );
  svg.setAttribute("width", String(naturalMapWidth(viewBoxWidth, fontSize)));
  const width = svg.getBoundingClientRect().width;
  if (!width) return;
  const fit =
    root.hasAttribute("data-map-fit") && !svg.hasAttribute("font-size");
  // A rounded SVG height can constrain the viewBox more than its CSS width.
  const scale = fit && svg.getScreenCTM()?.a;
  const drawnWidth = scale && scale > 0 ? viewBoxWidth * scale : width;
  const minimum = fit ? parseFloat(getComputedStyle(svg).fontSize) : undefined;
  root.style.setProperty(
    "--cmap-label-min",
    `${labelMinimum(viewBoxWidth, drawnWidth, minimum)}px`,
  );
}
/** Measurements are browser-owned; all fitting decisions are pure model math. */
export function sizeLabels(
  root: HTMLElement,
  map: ResolvedMap,
  geo: Geometry,
  rewrap = false,
) {
  const svg = root.querySelector<SVGSVGElement>(".map svg")!;
  sizeMap(root, svg, viewport(map.viewBox)[2]);
  svg.querySelectorAll<SVGGElement>(".node").forEach((group) => {
    const node = map.nodes[group.dataset.node!];
    if (node) fitNodeText(group, node.box, geo);
  });
  fitEdgeLabels(root, map, svg, rewrap);
}

/** Fit one node exactly as the player does, including tag spacing. */
export function fitNodeText(group: SVGGElement, box: number[], geo: Geometry) {
  const tag = group.querySelector<SVGTextElement>(".tag");
  if (!tag) return;
  tag.removeAttribute("textLength");
  const icon = group.querySelector(".kind-icon");
  const available = box[2] - 16 - (icon ? iconSlot : 0);
  if ((!icon || available > 0) && tag.getComputedTextLength() > available) {
    tag.setAttribute("textLength", String(available));
    tag.setAttribute("lengthAdjust", "spacing");
  }
  const label = group.querySelector<SVGTextElement>("text:not(.tag)")!;
  label.setAttribute("y", String(box[1] + 17));
  tag.setAttribute("y", String(box[1] + 32));
  const fitted = fitNodeLabels(box, geo.textBox(label), geo.textBox(tag));
  label.setAttribute("y", String(fitted.main));
  tag.setAttribute("y", String(fitted.tag));
}

function fitEdgeLabels(
  root: HTMLElement,
  map: ResolvedMap,
  svg: SVGSVGElement,
  rewrap: boolean,
) {
  svg.querySelectorAll<SVGTextElement>(".etext").forEach((label) => {
    const id = label.dataset.edge!;
    const edge = map.edges[id];
    if (!edge.label) return;
    label.textContent = edge.label.text;
    const sizes = map.measurement?.labels ?? {};
    const size = Object.hasOwn(sizes, id) ? sizes[id] : undefined;
    const lines =
      size && !rewrap
        ? size.wrap
          ? wrappedLines(size, edge.label.at)
          : null
        : fitEdgeLabel(
            edge.label.text,
            edge.label.at,
            viewport(map.viewBox)[0] + viewport(map.viewBox)[2],
            label.getComputedTextLength(),
            parseFloat(getComputedStyle(label).fontSize),
          );
    if (!lines) return;
    label.replaceChildren(
      ...lines.map((line) => {
        const span = root.ownerDocument.createElementNS(
          "http://www.w3.org/2000/svg",
          "tspan",
        );
        span.setAttribute("x", String(line.x));
        span.setAttribute("y", String(line.y));
        span.textContent = line.text;
        return span;
      }),
    );
  });
}
