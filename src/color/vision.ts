import { deltaE, fromLinear, toLinear, toOklab, type Triple } from "./space.js";

export type Vision = "normal" | "protanopia" | "deuteranopia" | "tritanopia";

// Machado et al. (2009), severity 1.0, applied to linear sRGB.
const matrices: Record<Exclude<Vision, "normal">, readonly Triple[]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

export function simulate(rgb: Triple, vision: Vision): Triple {
  if (vision === "normal") return rgb;
  const [r, g, b] = toLinear(rgb);
  const result = matrices[vision].map(([x, y, z]) =>
    Math.max(0, Math.min(1, x * r + y * g + z * b)),
  );
  return fromLinear(result as unknown as Triple);
}

/** Ties keep normal vision, then the first simulation in the declared order. */
export function worstPair(
  a: Triple,
  b: Triple,
): { distance: number; vision: Vision } {
  const visions: Vision[] = [
    "normal",
    "protanopia",
    "deuteranopia",
    "tritanopia",
  ];
  let result = { distance: Infinity, vision: "normal" as Vision };
  for (const vision of visions) {
    const distance = deltaE(
      toOklab(simulate(a, vision)),
      toOklab(simulate(b, vision)),
    );
    if (distance < result.distance) result = { distance, vision };
  }
  return result;
}
