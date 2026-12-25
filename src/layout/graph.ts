import { shape } from "../schema/outline.js";
import type { SourceMap } from "../schema.js";
import type {
  LabelMeasurer,
  LabelSize,
  LabelStyle,
  LayoutGraph,
  LayoutNode,
} from "./types.js";
import { iconSpace } from "../schema/viewport.js";
import { measured } from "./measured.js";
function nodeTextWidth(size: LabelSize): number {
  return size.width + Math.max(0, size.left ?? 0) + 24;
}
function nodeSize(
  map: SourceMap,
  id: string,
  measure: LabelMeasurer,
): LayoutNode {
  const n = map.nodes[id];
  const labels = [
    n.label,
    ...map.scenarios.flatMap((s) =>
      s.nodeLabels && Object.hasOwn(s.nodeLabels, id) ? [s.nodeLabels[id]] : [],
    ),
  ];
  const sizes = labels.map((text) =>
    measured(measure, text, { fontSize: 12.5, mono: !!n.mono }),
  );
  const tag = measured(measure, n.tag ?? "", {
    fontSize: 10.5,
    mono: true,
    letterSpacing: 0.525,
  });
  const block = {
    id,
    ...(n.lane ? { lane: n.lane } : {}),
    width: Math.ceil(
      iconSpace(map, n) +
        Math.max(60, ...sizes.map(nodeTextWidth), nodeTextWidth(tag)),
    ),
    height: Math.ceil(
      Math.max(
        n.tag ? 50 : 36,
        ...sizes.map((s) => s.height + (n.tag ? tag.height + 22 : 20)),
      ),
    ),
  };
  return sizeForShape(block, shape(map, n), map.direction);
}
function sizeForShape(block: LayoutNode, s?: string, direction?: string) {
  const { width: w, height: h } = block;
  const size = (width: number, height = width) => ({ ...block, width, height });
  switch (s) {
    case "initial":
      return size(16);
    case "final":
      return size(20);
    case "bar":
      return direction === "right" ? size(6, 60) : size(60, 6);
    case "diamond":
      return size(2 * w, 2 * h);
    case "circle":
      return size(Math.ceil(Math.hypot(w, h)));
    case "rounded":
      return size(w + 36, h);
    default:
      return block;
  }
}
export function layoutGraph(
  map: SourceMap,
  measure: LabelMeasurer,
): LayoutGraph {
  return {
    direction: map.direction ?? "down",
    nodes: Object.keys(map.nodes).map((id) => nodeSize(map, id, measure)),
    edges: Object.entries(map.edges).map(([id, e]) => ({
      id,
      from: e.from,
      to: e.to,
      ...(e.label === undefined
        ? {}
        : {
            label: {
              ...measured(measure, e.label, {
                fontSize: 10.5,
                mono: true,
                edge: id,
              }),
              text: e.label,
            },
          }),
    })),
    lanes: Object.entries(map.lanes).map(([id, l]) => ({
      id,
      label: measured(measure, l.label, {
        fontSize: 10.5,
        mono: true,
        letterSpacing: 0.63,
      }),
    })),
  };
}
