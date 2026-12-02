import { contrast } from "./contrast.js";
import { parseHex } from "./hex.js";
import { deltaE, fromOklab, fromOklch, toOklab, type Triple } from "./space.js";
import { simulate } from "./vision.js";

export interface Candidate {
  hex: string;
  views: Triple[];
}

export function candidate(hex: string): Candidate {
  const rgb = parseHex(hex, "colour");
  return {
    hex,
    views: (
      ["normal", "protanopia", "deuteranopia", "tritanopia"] as const
    ).map((vision) => toOklab(simulate(rgb, vision))),
  };
}

export function separation(a: Candidate, b: Candidate): number {
  return Math.min(...a.views.map((view, i) => deltaE(view, b.views[i])));
}

const inGamut = (rgb: Triple): boolean => rgb.every((c) => c >= 0 && c <= 1);

/** Preserve lightness and hue when an accent needs less chroma to fit sRGB. */
export function lchHex(
  L: number,
  C: number,
  h: number,
  map = false,
): string | undefined {
  const rgbAt = (chroma: number) => fromOklab(fromOklch([L, chroma, h]));
  let rgb = rgbAt(C);
  if (!inGamut(rgb) && map) {
    let low = 0;
    let high = C;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (inGamut(rgbAt(mid))) low = mid;
      else high = mid;
    }
    rgb = rgbAt(low);
  }
  if (!inGamut(rgb)) return undefined;
  return (
    "#" +
    rgb
      .map((c) =>
        Math.round(c * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Quantize before scoring: all constraints apply to the emitted colours. */
export function candidates(
  hue: number,
  dark: boolean,
  backgrounds: Triple[],
): Candidate[] {
  const result: Candidate[] = [];
  const levels = dark ? [0.62, 0.68, 0.74, 0.8] : [0.3, 0.42, 0.48, 0.54, 0.6];
  for (const L of levels) {
    for (const C of [0.09, 0.12, 0.15]) {
      const hex = lchHex(L, C, hue);
      if (
        hex &&
        backgrounds.every((bg) => contrast(parseHex(hex, "colour"), bg) >= 3)
      )
        result.push(candidate(hex));
    }
  }
  return result;
}
