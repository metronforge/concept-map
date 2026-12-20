import type { Heading } from "../layout/heading-extents.js";
import type { TextMeasurement } from "../layout/text-measurement.js";
import { measureSvgText } from "./textBounds.js";

/**
 * Wait for fonts, then measure lane and frame headings as a connected player
 * draws them. Pass the result to checkHeadings() at once; recreate it after
 * fonts or width change.
 */
export async function createHeadingMeasurer(
  root: HTMLElement,
): Promise<(heading: Heading) => TextMeasurement> {
  await root.ownerDocument.fonts.ready;
  return headingMeasurer(root);
}

/** Bounds of the drawn heading text, in map units. */
export function headingMeasurer(root: ParentNode) {
  return ({ kind, id }: Heading): TextMeasurement => {
    const group = [...root.querySelectorAll<SVGGElement>(`g.${kind}`)].find(
      (g) => g.dataset[kind] === id,
    );
    const text = group?.querySelector<SVGTextElement>(":scope > text");
    if (!text) throw new RangeError(`Heading not drawn: ${kind} ${id}`);
    return measureSvgText(text);
  };
}
