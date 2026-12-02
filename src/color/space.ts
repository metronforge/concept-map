/** Internal colour coordinates: encoded sRGB, linear RGB, OKLab or OKLCH. */
export type Triple = readonly [number, number, number];

// sRGB transfer function, WCAG 2.2 relative luminance definition.
export function toLinear(rgb: Triple): Triple {
  return rgb.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as unknown as Triple;
}

export function fromLinear(rgb: Triple): Triple {
  return rgb.map((c) =>
    c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055,
  ) as unknown as Triple;
}

// Ottosson's updated linear-sRGB matrices (2021-01-25).
// https://bottosson.github.io/posts/oklab/
export function toOklab(rgb: Triple): Triple {
  const [r, g, b] = toLinear(rgb);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Unclamped: the generator must be able to reject out-of-gamut colours. */
export function fromOklab([L, a, b]: Triple): Triple {
  // Inverses of the forward matrices, retaining precision for round trips.
  const l =
    (0.9999999984505201 * L +
      0.3963377921737678 * a +
      0.21580375806075877 * b) **
    3;
  const m =
    (1.0000000088817607 * L -
      0.10556134232365634 * a -
      0.0638541747717059 * b) **
    3;
  const s =
    (1.0000000546724108 * L -
      0.08948418209496575 * a -
      1.2914855378640917 * b) **
    3;
  return fromLinear([
    4.076741661347994 * l - 3.3077115904081937 * m + 0.23096992872942781 * s,
    -1.2684380040921763 * l + 2.609757400663372 * m - 0.34131939631021957 * s,
    -0.004196086541837074 * l - 0.7034186144594495 * m + 1.7076147009309446 * s,
  ]);
}

export function toOklch([L, a, b]: Triple): Triple {
  return [
    L,
    Math.hypot(a, b),
    ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
  ];
}

export function fromOklch([L, C, h]: Triple): Triple {
  const radians = (h * Math.PI) / 180;
  return [L, C * Math.cos(radians), C * Math.sin(radians)];
}

/** Euclidean OKLab distance, unscaled (black to white is 1). */
export function deltaE(a: Triple, b: Triple): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
