import { contrast } from "./contrast.js";
import type { Colors } from "./hex.js";
import type { ColorReport } from "./types.js";

export function checkRoles(colors: Colors, report: ColorReport): void {
  for (const [path, color] of colors) {
    if (path === "base.bg" || path === "base.node") continue;
    const ghost = path.startsWith("ghost.");
    const text = path === "base.fg" || path === "base.mutedFg";
    // The base border frames controls and the map; it carries no layer meaning.
    const minimum = ghost
      ? path === "ghost.text"
        ? 2
        : 1.3
      : path === "base.border"
        ? 1
        : text
          ? 4.5
          : 3;
    for (const background of ["base.bg", "base.node"]) {
      const ratio = contrast(color, colors.get(background)!);
      report.metrics.contrasts.push({ path, background, ratio, minimum });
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
