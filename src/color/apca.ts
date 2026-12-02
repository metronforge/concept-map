/**
 * APCA SA98G (apca-w3 0.1.9), adapted to normalized sRGB triples.
 * Copyright © 2019–2023 Andrew Somers / Myndex. See APCA-LICENSE.md.
 * Reference: https://github.com/Myndex/apca-w3/blob/master/src/apca-w3.js
 */
import type { Triple } from "./space.js";

// APCA uses a simple display exponent, not WCAG's sRGB transfer curve.
function softLuminance([r, g, b]: Triple): number {
  const y = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  return y > 0.022 ? y : y + (0.022 - y) ** 1.414;
}

/** Signed informational Lc: positive for dark-on-light, negative for reverse. */
export function apcaLc(foreground: Triple, background: Triple): number {
  const text = softLuminance(foreground);
  const bg = softLuminance(background);
  if (Math.abs(bg - text) < 0.0005) return 0;
  if (bg > text) {
    const signal = (bg ** 0.56 - text ** 0.57) * 1.14;
    return signal < 0.1 ? 0 : (signal - 0.027) * 100;
  }
  const signal = (bg ** 0.65 - text ** 0.62) * 1.14;
  return signal > -0.1 ? 0 : (signal + 0.027) * 100;
}
