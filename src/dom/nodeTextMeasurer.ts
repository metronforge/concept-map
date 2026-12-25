import type { ResolvedMap } from "@metronforge/concept-map";
import type {
  NodeTextMeasurement,
  NodeTextVariant,
} from "@metronforge/concept-map/layout";
import { measureSvgText } from "./textBounds.js";
import { fitNodeText, geometry } from "./geometry.js";

/**
 * Wait for fonts, then measure variants in a connected player's current styles.
 * Call checkNodeText() immediately with the result; recreate after fonts or width change.
 */
export async function createNodeTextMeasurer(
  root: HTMLElement,
  map: ResolvedMap,
): Promise<(variant: NodeTextVariant) => NodeTextMeasurement> {
  await root.ownerDocument.fonts.ready;
  return nodeTextMeasurer(root, map);
}

/** Synchronous refinement input; font-ready/loadingdone observers retry later. */
export function readyNodeTextMeasurer(root: HTMLElement, map: ResolvedMap) {
  return root.ownerDocument.fonts.status === "loaded"
    ? nodeTextMeasurer(root, map)
    : undefined;
}

function nodeTextMeasurer(
  root: HTMLElement,
  map: ResolvedMap,
): (variant: NodeTextVariant) => NodeTextMeasurement {
  return (variant) => {
    const original = [...root.querySelectorAll<SVGGElement>(".node")].find(
      (group) => group.dataset.node === variant.node,
    );
    if (!original) throw new RangeError(`Node not drawn: ${variant.node}`);
    const clone = original.cloneNode(true) as SVGGElement;
    Object.assign(clone.style, { visibility: "hidden", pointerEvents: "none" });
    original.parentElement!.append(clone);
    try {
      return measureVariant(clone, map, variant);
    } finally {
      clone.remove();
    }
  };
}

function measureVariant(
  group: SVGGElement,
  map: ResolvedMap,
  variant: NodeTextVariant,
): NodeTextMeasurement {
  const node = map.nodes[variant.node];
  const scenario = map.scenarios.find((s) => s.id === variant.scenario);
  const label = group.querySelector<SVGTextElement>("text:not(.tag)")!;
  label.textContent =
    variant.kind === "label"
      ? variant.text
      : scenario?.nodeLabels && Object.hasOwn(scenario.nodeLabels, variant.node)
        ? scenario.nodeLabels[variant.node]
        : node.label;
  const tag = group.querySelector<SVGTextElement>(".tag");
  if (tag) tag.textContent = variant.kind === "tag" ? variant.text : node.tag!;
  // geometry.textBox reads SVG-local bounds, independent of viewport scaling.
  fitNodeText(group, map, node, geometry(group.ownerSVGElement!));
  return measureSvgText(variant.kind === "tag" ? tag! : label);
}
