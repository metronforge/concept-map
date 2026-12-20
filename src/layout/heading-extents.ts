import type { ResolvedMap, SourceMap } from "../schema.js";
import { frameText, laneGeometry } from "../schema/heading-positions.js";
import { bounds } from "./geometry.js";
import { positionedText, type TextMeasurement } from "./positioned-text.js";
import { measureMono } from "./text-size.js";
import type { LayoutBox } from "./types.js";

/** A lane or frame identified independently of its label. */
export interface Heading {
  kind: "lane" | "frame";
  id: string;
}

export interface HeadingExtent {
  heading: Heading;
  owner: LayoutBox;
  text: TextMeasurement;
  /** Union of the background and its attached heading. */
  box: LayoutBox;
}

function estimate(heading: Heading, label: string, [x, y]: number[]) {
  // Both default styles use weight 600 with unchanged case. The mono table
  // has the same advance at every weight.
  const fontSize = heading.kind === "lane" ? 10.5 : 10;
  const text = positionedText(
    label,
    { fontSize, mono: true, letterSpacing: 0.06 * fontSize },
    x,
    y,
    measureMono,
  );
  if (heading.kind === "frame") text.box[0] -= text.box[2]; // text-anchor="end"
  return text;
}

/** Keep the original box and text separate for contacts with hand drawings. */
export function occupiedHeadingExtents(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  measure?: (heading: Heading & { text: string }) => TextMeasurement,
): HeadingExtent[] {
  const extents: HeadingExtent[] = [];
  function attach(
    heading: Heading,
    label: string,
    owner: LayoutBox,
    anchor: number[],
  ) {
    if (!/[^ \t\n\r]/.test(label)) return;
    const text = measure
      ? measure({ ...heading, text: label })
      : estimate(heading, label, anchor);
    if (text.box[2] > 0)
      extents.push({ heading, owner, text, box: bounds([owner, text.box]) });
  }
  for (const [id, lane] of Object.entries(source.lanes)) {
    const { box, text } = laneGeometry(resolved.lanes[id], resolved);
    attach({ kind: "lane", id }, lane.label, box as LayoutBox, text);
  }
  for (const [id, frame] of Object.entries(source.frames)) {
    const { box } = resolved.frames[id];
    attach({ kind: "frame", id }, frame.label, box, frameText(box));
  }
  return extents;
}
