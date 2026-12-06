import type { ResolvedMap } from "../../schema.js";
import type { LabelMeasurer } from "../types.js";
import { measured } from "../measured.js";
import { TEXT } from "./drawn.js";
import type { Rect } from "./plane.js";

export interface Heading {
  id: string;
  owner: string;
  provenance: "measured" | "estimated";
  box: Rect;
  bounds: Rect;
  uncertainty: number;
}

/** Independent heading geometry; backgrounds are bounds, never obstacles. */
export function headingShapes(
  map: ResolvedMap,
  size: number,
  measure: LabelMeasurer,
): Heading[] {
  const scale = size / TEXT;
  const lanes = Object.entries(map.lanes).map(([id, lane]) => {
    const x = lane.x ?? 6 * scale;
    const bounds: Rect = [
      x,
      lane.y,
      lane.w ?? map.viewBox[0] - 12 * scale,
      lane.h,
    ];
    const tx = map.direction === "right" ? x + 10 * scale : 16 * scale;
    return heading(
      `lane:${id}`,
      lane.label,
      bounds,
      tx,
      lane.y + 16 * scale,
      size,
      false,
      measure,
    );
  });
  return lanes.concat(frameHeadings(map, size, measure));
}

function frameHeadings(map: ResolvedMap, size: number, measure: LabelMeasurer) {
  const scale = size / TEXT;
  return Object.entries(map.frames).map(([id, frame]) => {
    const [x, y, w] = frame.box;
    return heading(
      `frame:${id}`,
      frame.label,
      frame.box,
      x + w - 8 * scale,
      y + 16 * scale,
      10 * scale,
      true,
      measure,
    );
  });
}

function heading(
  owner: string,
  text: string,
  bounds: Rect,
  x: number,
  y: number,
  fontSize: number,
  end: boolean,
  measure: LabelMeasurer,
): Heading {
  const m = measured(measure, text, {
    fontSize,
    mono: true,
    letterSpacing: fontSize * 0.06,
    heading: owner,
  });
  const padding = m.padding ?? 0;
  return {
    id: `heading:${owner}`,
    owner,
    provenance: m.provenance === "measured" ? "measured" : "estimated",
    bounds,
    box: [
      x - (end ? (m.advance ?? m.width) : 0) + (m.left ?? 0) - padding,
      y - (m.ascent ?? (m.height * 5) / 6) - padding,
      m.width + 2 * padding,
      m.height + 2 * padding,
    ],
    uncertainty: m.uncertainty ?? 0,
  };
}
