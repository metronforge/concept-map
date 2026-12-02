import { deltaE, toOklab } from "./space.js";
import { simulate, worstPair, type Vision } from "./vision.js";
import type { Colors } from "./hex.js";
import type { ColorReport } from "./types.js";

export function checkPairs(colors: Colors, report: ColorReport): void {
  const layers = [...colors.keys()].filter((key) => key.startsWith("layers."));
  const paths = [...layers, "accent"];
  for (let i = 0; i < layers.length; i++) {
    for (const other of paths.slice(i + 1)) {
      const path = paths[i];
      const a = colors.get(path)!;
      const b = colors.get(other)!;
      const pair = worstPair(a, b);
      const distances = {} as Record<Vision, number>;
      for (const vision of [
        "normal",
        "protanopia",
        "deuteranopia",
        "tritanopia",
      ] as const) {
        distances[vision] = deltaE(
          toOklab(simulate(a, vision)),
          toOklab(simulate(b, vision)),
        );
      }
      report.metrics.pairs.push({ path, other, ...pair, distances });
      if (pair.distance < 0.06)
        report.defects.push({
          kind: "indistinct",
          severity: pair.distance < 0.04 ? "hard" : "advice",
          path,
          values: { other, ...pair },
        });
    }
  }
  if (layers.length > 6)
    report.defects.push({
      kind: "tooManyLayers",
      severity: "advice",
      path: "layers",
      values: { count: layers.length, maximum: 6 },
    });
}
