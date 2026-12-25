import { escapeHtml } from "./inline.js";
import { outline } from "../schema/outline.js";

/** SVG attributes in drawing units, shared by first paint and geometry swaps. */
export function drawing(
  s: string,
  box: number[],
): Record<string, string | number> {
  const { cx, cy, a, b, r, diamond } = outline(s, box);
  if (diamond)
    return {
      points: `${cx} ${cy - b} ${cx + a} ${cy} ${cx} ${cy + b} ${cx - a} ${cy}`,
    };
  return { x: cx - a, y: cy - b, width: 2 * a, height: 2 * b, rx: r };
}
export function dot(box: number[]) {
  const { cx, cy, r } = outline("final", box);
  return { cx, cy, r: r * 0.6 };
}
function element(tag: string, attrs: object, style: string) {
  return `<${tag} class="${style}"${Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join("")}></${tag}>`;
}
export function renderOutline(s: string | undefined, box: number[]) {
  const [x, y, w, h] = box;
  if (!s)
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"></rect>`;
  return (
    element(
      s === "diamond" ? "polygon" : "rect",
      drawing(s, box),
      "outline shape-" + escapeHtml(s),
    ) + (s === "final" ? element("circle", dot(box), "dot") : "")
  );
}
