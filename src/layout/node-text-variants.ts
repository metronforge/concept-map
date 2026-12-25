import { mark, shape } from "../schema/outline.js";
import type { SourceMap } from "@metronforge/concept-map";
import type { TextMeasurement } from "./text-measurement.js";

/** One text variant to measure in its rendered position, in map units. */
export interface NodeTextVariant {
  node: string;
  /** Null identifies the base text; otherwise the scenario id. */
  scenario: string | null;
  kind: "label" | "tag";
  text: string;
}

/** Nonempty labels and tags, including the tag at every scenario's position. */
export function nodeTextVariants(
  source: Pick<SourceMap, "nodes" | "scenarios" | "kinds">,
  node: string,
): NodeTextVariant[] {
  const data = source.nodes[node];
  if (mark(shape(source, data))) return [];
  return [
    { scenario: null, text: data.label },
    ...source.scenarios.map((s) => ({
      scenario: s.id,
      text:
        s.nodeLabels && Object.hasOwn(s.nodeLabels, node)
          ? s.nodeLabels[node]
          : data.label,
    })),
  ].flatMap(({ scenario, text }) => {
    const labels: NodeTextVariant[] = [
      { node, scenario, kind: "label", text },
      ...(data.tag
        ? [{ node, scenario, kind: "tag" as const, text: data.tag }]
        : []),
    ];
    return labels.filter((variant) => variant.text);
  });
}

/** Adapt a positioned measurer to occupiedNodeExtents without font imports.
 * Recreate/reuse only while source text, fonts and drawn positions stay current.
 */
export function nodeTextBounds(
  source: Pick<SourceMap, "nodes" | "scenarios">,
  measure: (variant: NodeTextVariant) => TextMeasurement,
): (node: string) => TextMeasurement[] {
  return (node) => nodeTextVariants(source, node).map(measure);
}
