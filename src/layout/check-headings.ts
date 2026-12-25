import type { ResolvedMap, SourceMap } from "@metronforge/concept-map";
import {
  occupiedHeadingExtents,
  type Heading,
  type HeadingExtent,
} from "./heading-extents.js";
import { STEP_RADIUS, TEXT } from "./node-attachments.js";
import { lineGap } from "./stages/contacts.js";
import { labels, nodeSteps, steps } from "./stages/drawn.js";
import { containment, type NodeTextOverflow } from "./stages/node-text-fit.js";
import { boundedPolylines } from "./stages/paths.js";
import { circleRectGap, rectGap } from "./stages/plane.js";
import { painted } from "./stages/visibility.js";
import type { TextMeasurement } from "./text-measurement.js";
import { measureMono } from "./text-size.js";

/** Distances use the heading's em. A touch has zero overlap. */
export type HeadingFinding = {
  heading: Heading;
  measurement: TextMeasurement["measurement"];
  uncertainty: number;
} & (
  | { kind: "clipped"; overflow: NodeTextOverflow["overflow"] }
  | { kind: "heading"; other: Heading; overlap: number }
  | {
      kind: "node" | "path" | "label" | "badge";
      other: string;
      overlap: number;
    }
);

/** Check lane and frame headings independently of check() and strict layout. */
export function checkHeadings(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  measure?: (heading: Heading & { text: string }) => TextMeasurement,
): HeadingFinding[] {
  const headings = occupiedHeadingExtents(source, resolved, measure);
  if (!headings.length) return [];
  const shapes = targets(resolved);
  return headings.flatMap((h, i) => [
    ...clipping(h),
    ...headingContacts(h, headings.slice(i + 1)),
    ...nodeContacts(h, shapes),
    ...pathContacts(h, shapes),
    ...labelContacts(h, shapes),
    ...badgeContacts(h, shapes),
  ]);
}

type Targets = ReturnType<typeof targets>;

function targets(map: ResolvedMap) {
  // The whole map shows every number reachable in that scenario.
  const visible = new Set(
    map.scenarios.flatMap((s, i) => painted(map, s, i, "all")),
  );
  return {
    nodes: Object.entries(map.nodes),
    paths: Object.entries(map.edges).map(([id, edge]) => ({
      id,
      ...boundedPolylines(edge.path),
    })),
    labels: labels(map, TEXT, measureMono),
    badges: [...steps(map), ...nodeSteps(map, TEXT)].filter(({ id }) =>
      visible.has(id),
    ),
  };
}

function clipping(extent: HeadingExtent): HeadingFinding[] {
  const { heading, owner, box, text } = extent;
  const [x, y, w, h] = owner;
  // Compare edges, since subtracting the origin can round a fractional size.
  if (
    box[0] === x &&
    box[1] === y &&
    x + box[2] === x + w &&
    y + box[3] === y + h
  )
    return [];
  const result = containment(owner, text);
  return result ? [{ heading, kind: "clipped", ...result }] : [];
}

function contact(
  { heading, text }: HeadingExtent,
  target:
    | { kind: "heading"; other: Heading }
    | { kind: "node" | "path" | "label" | "badge"; other: string },
  gap: number,
  allowance = 0,
): HeadingFinding[] {
  if (gap > 0) return [];
  return [
    {
      heading,
      ...target,
      overlap: Math.max(0, -gap) / text.fontSize,
      measurement: text.measurement,
      uncertainty: (text.uncertainty + allowance) / text.fontSize,
    },
  ];
}

function headingContacts(h: HeadingExtent, others: HeadingExtent[]) {
  return others.flatMap(({ heading, text }) =>
    contact(
      h,
      { kind: "heading", other: heading },
      rectGap(h.text.box, text.box),
      text.uncertainty,
    ),
  );
}

function nodeContacts(h: HeadingExtent, { nodes }: Targets) {
  return nodes.flatMap(([other, node]) =>
    contact(h, { kind: "node", other }, rectGap(h.text.box, node.box)),
  );
}

function pathContacts(h: HeadingExtent, { paths }: Targets) {
  return paths.flatMap((path) =>
    contact(h, { kind: "path", other: path.id }, lineGap(path, h.text.box)),
  );
}

function labelContacts(h: HeadingExtent, { labels }: Targets) {
  return labels.flatMap(({ id, box }) =>
    contact(h, { kind: "label", other: id }, rectGap(h.text.box, box)),
  );
}

function badgeContacts(h: HeadingExtent, { badges }: Targets) {
  return badges.flatMap(({ id, at }) =>
    contact(
      h,
      { kind: "badge", other: id },
      circleRectGap(at, STEP_RADIUS, h.text.box),
    ),
  );
}
