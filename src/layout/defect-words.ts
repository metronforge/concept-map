import type { UnsupportedHint } from "./types.js";

/** Report order matches the contact groups of the drawing check. */
export const contactDefectKinds = [
  "label-label",
  "line-label",
  "label-box",
  "step-label",
  "step-box",
  "step-step",
  "line-box",
] as const;

export const defectWords = {
  "label-label": ["arrow labels overlap", "arrow labels would overlap"],
  "line-label": [
    "a line crosses an arrow label",
    "a line would cross an arrow label",
  ],
  "label-box": [
    "an arrow label covers a box",
    "an arrow label would cover a box",
  ],
  "step-label": [
    "a step number covers an arrow label",
    "a step number would cover an arrow label",
  ],
  "step-box": ["a step number covers a box", "a step number would cover a box"],
  "step-step": ["step numbers overlap", "step numbers would overlap"],
  "line-box": ["a line passes over a box", "a line would pass over a box"],
  "box-box": ["boxes overlap", "boxes would overlap"],
  "shared-segment": ["arrows share a segment", "arrows would share a segment"],
  crossing: ["arrows cross", "arrows would cross"],
  viewport: ["outside viewport", "outside the viewport"],
  detached: ["an arrow end is detached", "an arrow end would be detached"],
  penetrates: ["an arrow runs inside a box", "an arrow would run inside a box"],
  empty: ["an arrow draws no line", "an arrow would draw no line"],
  disconnected: [
    "an arrow is drawn in pieces",
    "an arrow would be drawn in pieces",
  ],
} as const;

export function describeHintDefects(
  defects: NonNullable<UnsupportedHint["defects"]>,
  name: (id: string) => string,
): string {
  const shown = defects
    .slice(0, 2)
    .map(
      ({ kind, objects }) =>
        `${defectWords[kind][1]}: ${objects.map(name).join(" and ")}`,
    );
  if (defects.length > 2) shown.push(`and ${defects.length - 2} more`);
  return shown.join("; ");
}
