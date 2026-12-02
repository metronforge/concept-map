import { ColorError } from "./errors.js";
import { parseTheme } from "./hex.js";
import { checkRoles } from "./roles.js";
import { checkPairs } from "./pairs.js";
import { checkGhostOrder } from "./ghost.js";
import type { ColorReport, Theme } from "./types.js";

/** Check opaque host roles without changing their colours. */
export function checkColors(
  theme: Theme,
  options: { strict?: boolean } = {},
): ColorReport {
  const colors = parseTheme(theme);
  const report: ColorReport = {
    defects: [],
    metrics: { contrasts: [], pairs: [] },
  };
  checkRoles(colors, report);
  checkPairs(colors, report);
  checkGhostOrder(colors, report);
  if (options.strict && report.defects.some((d) => d.severity === "hard")) {
    throw new ColorError("Theme has hard colour defects", undefined, report);
  }
  return report;
}
