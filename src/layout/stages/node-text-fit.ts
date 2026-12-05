import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Rect } from "./plane.js";

/** One text variant to measure in its rendered position, in map units. */
export interface NodeTextVariant {
  node: string;
  /** Null identifies the base text; otherwise the scenario id. */
  scenario: string | null;
  kind: "label" | "tag";
  text: string;
}

/** Supplied by a font-table or browser adapter, never by a layout engine. */
export interface NodeTextMeasurement {
  box: [number, number, number, number];
  fontSize: number;
  measurement: "measured" | "estimated";
  /** Boundary displacement allowance in map units. */
  uncertainty: number;
}

/** Soft containment finding; distances use this text's own em. */
export interface NodeTextOverflow extends NodeTextVariant {
  overflow: { left: number; top: number; right: number; bottom: number };
  measurement: NodeTextMeasurement["measurement"];
  uncertainty: number;
}

/**
 * Judge every base and scenario text variant against the actual drawn box.
 * The adapter measures the requested variant, including any browser fitting.
 * Nominal overflow is reported with its allowance; it is never a hard defect.
 */
export function nodeTextFit(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  measure: (variant: NodeTextVariant) => NodeTextMeasurement,
): NodeTextOverflow[] {
  return Object.entries(source.nodes).flatMap(([node, data]) => {
    const variants = [
      { scenario: null, text: data.label },
      ...source.scenarios.map((s) => ({
        scenario: s.id,
        text:
          s.nodeLabels && Object.hasOwn(s.nodeLabels, node)
            ? s.nodeLabels[node]
            : data.label,
      })),
    ];
    return variants.flatMap(({ scenario, text }) => {
      const labels: NodeTextVariant[] = [
        { node, scenario, kind: "label", text },
        ...(data.tag
          ? [{ node, scenario, kind: "tag" as const, text: data.tag }]
          : []),
      ];
      return labels.flatMap((variant) => {
        if (!variant.text) return [];
        const result = containment(resolved.nodes[node].box, measure(variant));
        return result ? [{ ...variant, ...result }] : [];
      });
    });
  });
}

function containment(box: Rect, text: NodeTextMeasurement) {
  validate(text);
  const [x, y, w, h] = box;
  const [tx, ty, tw, th] = text.box;
  const em = text.fontSize;
  const overflow = {
    left: Math.max(0, (x - tx) / em),
    top: Math.max(0, (y - ty) / em),
    right: Math.max(0, (tx + tw - x - w) / em),
    bottom: Math.max(0, (ty + th - y - h) / em),
  };
  const uncertainty = text.uncertainty / em;
  if (![...Object.values(overflow), uncertainty].every(Number.isFinite))
    throw new RangeError("Invalid node text measurement");
  return Object.values(overflow).some((n) => n > 0)
    ? {
        overflow,
        measurement: text.measurement,
        uncertainty,
      }
    : null;
}

function validate(text: NodeTextMeasurement) {
  if (
    !text.box.every(Number.isFinite) ||
    text.box[2] < 0 ||
    text.box[3] <= 0 ||
    !Number.isFinite(text.fontSize) ||
    text.fontSize <= 0 ||
    !Number.isFinite(text.uncertainty) ||
    text.uncertainty < 0
  )
    throw new RangeError("Invalid node text measurement");
}
