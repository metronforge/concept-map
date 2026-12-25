import { drawing, dot } from "../render/outline.js";
import { shape, rim } from "../schema/outline.js";
import { viewport } from "../schema/viewport.js";
import type { ResolvedMap } from "../schema.js";
import { jumpPaths } from "../render/jumps.js";
import { lineJumpsEnabled } from "./line-jumps.js";
import { frameText, laneGeometry } from "../schema/heading-positions.js";
import { iconTransform } from "../render/icon.js";
import { nodeText } from "../schema/node-positions.js";
import { calloutPoint } from "../render/positions.js";
import { calloutRows } from "../model/badge-row.js";

function attributes(element: Element, values: Record<string, number | string>) {
  for (const [name, value] of Object.entries(values)) {
    const text = String(value);
    if (element.getAttribute(name) !== text) element.setAttribute(name, text);
  }
}
function move(element: Element, [x, y]: number[]) {
  attributes(element, { x, y });
}
function box(group: Element, [x, y, width, height]: number[]) {
  attributes(group.querySelector("rect")!, { x, y, width, height });
}

/** Apply another geometry of the same map without replacing live SVG elements.
 * The caller applies the current frame and fits text after these writes. */
export function updateDrawing(
  svg: SVGSVGElement,
  map: ResolvedMap,
  textSize: number,
) {
  attributes(svg, { viewBox: `${viewport(map.viewBox).join(" ")}` });
  updateNodes(svg, map, (12.5 * textSize) / 10.5);
  svg.querySelectorAll<SVGGElement>(".lane[data-lane]").forEach((group) => {
    const lane = laneGeometry(map.lanes[group.dataset.lane!], map);
    box(group, lane.box);
    move(group.querySelector("text")!, lane.text);
  });
  svg.querySelectorAll<SVGGElement>(".frame[data-frame]").forEach((group) => {
    const frame = map.frames[group.dataset.frame!];
    box(group, frame.box);
    move(group.querySelector("text")!, frameText(frame.box));
  });
  updateEdges(svg, map);
  const rows = calloutRows(map.callouts);
  svg
    .querySelectorAll<SVGGElement>(".callout[data-callout]")
    .forEach((group) => {
      const number = group.dataset.callout!;
      const node = map.nodes[map.callouts[number][0]];
      const [cx, cy] = rim(
        shape(map, node),
        node.box,
        calloutPoint(node.box, rows.get(number), textSize),
      );
      attributes(group.querySelector("circle")!, { cx, cy });
      move(group.querySelector("text")!, [cx, cy + 0.5]);
    });
}

function updateEdges(svg: SVGSVGElement, map: ResolvedMap) {
  const data = svg
    .closest("figure")
    ?.querySelector(":scope > script[data-map-data]");
  const paths = lineJumpsEnabled(data) ? jumpPaths(map) : undefined;
  svg.querySelectorAll<SVGGElement>("g.edge[data-edge]").forEach((group) => {
    const id = group.dataset.edge!;
    attributes(group.querySelector("path")!, {
      d: paths?.[id] ?? map.edges[id].path,
    });
  });
  svg.querySelectorAll<SVGTextElement>(".etext[data-edge]").forEach((label) => {
    move(label, map.edges[label.dataset.edge!].label!.at);
  });
}

function updateNodes(svg: SVGSVGElement, map: ResolvedMap, labelSize: number) {
  svg.querySelectorAll<SVGGElement>(".node[data-node]").forEach((group) => {
    const node = map.nodes[group.dataset.node!];
    const text = nodeText(map, node, labelSize);
    const s = shape(map, node);
    if (s) {
      attributes(group.querySelector(".outline")!, drawing(s, node.box));
      if (s === "final")
        attributes(group.querySelector(".dot")!, dot(node.box));
    } else box(group, node.box);
    if (!group.querySelector("text")) return;
    const icon = group.querySelector(".kind-icon");
    if (icon) attributes(icon, { transform: iconTransform(text.icon) });
    move(group.querySelector("text")!, text.main);
    const tag = group.querySelector(".tag");
    if (tag) move(tag, text.tag);
  });
}
