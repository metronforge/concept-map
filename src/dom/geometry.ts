import { xmlText } from "../render/inline.js";
import { nodeText } from "../schema/node-positions.js";
import { viewport, iconSpace } from "../schema/viewport.js";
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
    if (node) fitNodeText(group, map, node, geo);
  });
  fitEdgeLabels(root, map, svg, rewrap);
}

/** Fit one node exactly as the player does, including tag spacing. */
export function fitNodeText(
  group: SVGGElement,
  map: ResolvedMap,
  node: ResolvedMap["nodes"][string],
  geo: Geometry,
) {
  const label = group.querySelector<SVGTextElement>("text:not(.tag)");
  if (!label) return;
  const tag = group.querySelector<SVGTextElement>(".tag");
  if (!tag) {
    const size = parseFloat(
      label.ownerDocument.defaultView!.getComputedStyle(label).fontSize,
    );
    label.setAttribute("y", String(nodeText(map, node, size).main[1]));
    return;
  }
  tag.removeAttribute("textLength");
  const { box } = node;
  const icon = iconSpace(map, node);
  const available = box[2] - 16 - icon;
  if ((!icon || available > 0) && tag.getComputedTextLength() > available) {
    tag.setAttribute("textLength", String(available));
    tag.setAttribute("lengthAdjust", "spacing");
  }
  const positions = nodeText(map, node);
  const baseline = { main: positions.main[1], tag: positions.tag[1] };
  label.setAttribute("y", String(baseline.main));
  tag.setAttribute("y", String(baseline.tag));
  const fitted = fitNodeLabels(
    box,
    geo.textBox(label),
    geo.textBox(tag),
    baseline,
  );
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
    const text = xmlText(edge.label.text);
    label.textContent = text;
    const sizes = map.measurement?.labels ?? {};
    const size = Object.hasOwn(sizes, id) ? sizes[id] : undefined;
    const lines =
      size && !rewrap
        ? size.wrap
          ? wrappedLines(size, edge.label.at)
          : null
        : fitEdgeLabel(
            text,
            edge.label.at,
            viewport(map.viewBox)[0] + viewport(map.viewBox)[2],
            label.getComputedTextLength(),
            parseFloat(getComputedStyle(label).fontSize),
          );
    if (!lines) return;
    label.replaceChildren(
      ...lines.map((line) => edgeLabelSpan(root.ownerDocument, line)),
    );
  });
}

function edgeLabelSpan(
  document: Document,
  { x, y, text }: { x: number; y: number; text: string },
) {
  const span = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
  span.setAttribute("x", String(x));
  span.setAttribute("y", String(y));
  span.textContent = xmlText(text);
  return span;
}
