import type { ResolvedMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import { measured } from "../measured.js";
import type { LabelStyle } from "../types.js";
import { contactInputs } from "./contact-inputs.js";
import { labelContacts, stepContacts } from "./contacts.js";
import { viewportDefects } from "./viewport-check.js";
import { occupiedExtents, type NodeTextMeasurer } from "../occupied-extent.js";
import { TEXT } from "../node-attachments.js";

/** Checker IDs eligible to stay at their re-measured positions. */
export function fixedAnnotations(
  map: ResolvedMap,
  measurer: Measurer,
  nodeText?: NodeTextMeasurer,
  textSize = TEXT,
) {
  const { shapes, judge } = contactInputs(map, map, {
    textSize,
    measureLabel: (text, style) =>
      paintedSize(measurer, text, { ...style, fontSize: TEXT }),
  });
  if (nodeText)
    shapes.nodes = Object.entries(occupiedExtents(map, textSize, nodeText)).map(
      ([id, extent]) => ({ id, box: extent.box }),
    );
  const report = {
    labels: labelContacts(shapes, judge),
    steps: stepContacts(shapes, judge),
  };
  const touching = new Set(
    Object.values(report).flatMap((group) =>
      Object.values(group).flatMap((contacts) =>
        contacts.flatMap(({ a, b }) => [a, b]),
      ),
    ),
  );
  // An annotation outside the drawing space is not eligible to stay.
  for (const id of viewportDefects(map, shapes, textSize)) touching.add(id);
  const ids = Object.entries(map.edges).flatMap(([id, edge]) => [
    ...(edge.label ? [`label:${id}`] : []),
    ...(edge.badge ? [`step:${id}`] : []),
  ]);
  for (const [i, scenario] of map.scenarios.entries())
    for (const repeat of scenario.repeatBadges ?? [])
      ids.push(`repeat:${i}:${repeat.step}`);
  return new Set(ids.filter((id) => !touching.has(id)));
}

/** Include the painted halo without changing checker thresholds or metadata. */
function paintedSize(measurer: Measurer, text: string, style: LabelStyle) {
  const size = measured(measurer.measure.bind(measurer), text, style);
  const padding = size.padding ?? 0;
  return {
    ...size,
    left: (size.left ?? 0) - padding,
    ascent: (size.ascent ?? (size.height * 5) / 6) + padding,
    width: size.width + 2 * padding,
    height: size.height + 2 * padding,
  };
}
