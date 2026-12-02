import { contrast } from "./contrast.js";
import type { Colors } from "./hex.js";
import type { ColorReport } from "./types.js";

export function checkGhostOrder(colors: Colors, report: ColorReport): void {
  if (!colors.has("ghost.text")) return;
  const lines = [
    "base.mutedFg",
    ...[...colors.keys()].filter((key) => key.startsWith("layers.")),
  ];
  for (const path of ["ghost.text", "ghost.line"]) {
    const normals = path === "ghost.text" ? ["base.fg", "base.mutedFg"] : lines;
    // Current nodes retain their normal text; current strokes use the accent.
    const currentPath = path === "ghost.text" ? "base.fg" : "accent";
    for (const background of ["base.bg", "base.node"]) {
      const bg = colors.get(background)!;
      const ghost = contrast(colors.get(path)!, bg);
      const current = contrast(colors.get(currentPath)!, bg);
      for (const normalPath of normals) {
        const normal = contrast(colors.get(normalPath)!, bg);
        if (!(ghost < normal && normal <= current))
          report.defects.push({
            kind: "ghostOrder",
            severity: "hard",
            path,
            values: {
              background,
              normalPath,
              currentPath,
              ghost,
              normal,
              current,
            },
          });
      }
    }
  }
}
