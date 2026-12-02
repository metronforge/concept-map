import { apcaLc } from "./apca.js";
import { contrast } from "./contrast.js";
import type { Colors } from "./hex.js";
import type { ColorReport } from "./types.js";

export function checkRoles(colors: Colors, report: ColorReport): void {
  for (const [path, color] of colors) {
    if (path === "base.bg" || path === "base.node") continue;
    const ghost = path.startsWith("ghost.");
    const minimum = minimumContrast(path);
    for (const background of ["base.bg", "base.node"]) {
      const ratio = contrast(color, colors.get(background)!);
      report.metrics.contrasts.push({
        path,
        background,
        ratio,
        minimum,
        apcaLc: apcaLc(color, colors.get(background)!),
      });
      if (ratio < minimum)
        report.defects.push({
          kind: ghost ? "ghostFloor" : "contrast",
          severity: "hard",
          path,
          values: { background, ratio, minimum },
        });
    }
  }
}

function minimumContrast(path: string): number {
  if (path === "ghost.text") return 2;
  if (path === "ghost.line") return 1.3;
  // The base border frames controls and the map; it carries no layer meaning.
  if (path === "base.border") return 1;
  return path === "base.fg" || path === "base.mutedFg" ? 4.5 : 3;
}
