import { toLinear, type Triple } from "./space.js";

// https://www.w3.org/TR/WCAG22/#dfn-relative-luminance
function luminance(rgb: Triple): number {
  const [r, g, b] = toLinear(rgb);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio for opaque, encoded sRGB coordinates in [0, 1]. */
export function contrast(a: Triple, b: Triple): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
