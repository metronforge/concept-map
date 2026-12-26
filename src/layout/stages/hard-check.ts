import type { ResolvedMap, SourceMap } from "../../schema.js";
import { checkConstraints } from "./constraints.js";
import { contactInputs } from "./contact-inputs.js";
import { labelContacts, lineContacts, stepContacts } from "./contacts.js";
import { viewportDefects } from "./viewport-check.js";
import { boxOverlaps } from "./node-overlaps.js";
import { routeDefects } from "./edge-routes.js";
import { sharedSegments } from "./shared-segments.js";
import type { CheckOptions, LayoutReport } from "./quality.js";

export type HardReport = Pick<
  LayoutReport,
  | "hard"
  | "constraints"
  | "labels"
  | "steps"
  | "lines"
  | "overlaps"
  | "routes"
  | "viewport"
>;

/** The complete hard-defect check without descriptive crossing/reading metrics. */
export function checkHard(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions = {},
  routes?: HardReport["routes"],
): HardReport {
  return hardReport(
    source,
    resolved,
    contactInputs(source, resolved, options),
    sharedSegments,
    routes,
  );
}

/** A full report measures shared stretches. Sketch scores exclude them. */
export function hardReport(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  input: ReturnType<typeof contactInputs>,
  shared: typeof sharedSegments,
  routes?: HardReport["routes"],
): HardReport {
  const { shapes, size } = input;
  const report: HardReport = {
    hard: 0,
    viewport: viewportDefects(resolved, shapes, size),
    constraints: checkConstraints(source, resolved),
    ...pairReport(
      resolved,
      input,
      shared(resolved, size, input.tolerance),
      undefined,
      routes,
    ),
  };
  report.hard = hardCount(report);
  return report;
}

/** Routing uses the same pairs without the unrelated viewport, shared
 * segments or lane rules. */
export function pairReport(
  resolved: ResolvedMap,
  { shapes, judge, size, tolerance }: ReturnType<typeof contactInputs>,
  shared: LayoutReport["lines"]["shared"],
  distance?: (em: number) => number,
  routes?: HardReport["routes"],
) {
  return {
    labels: labelContacts(shapes, judge),
    steps: stepContacts(shapes, judge),
    lines: { boxes: lineContacts(shapes, judge), shared },
    overlaps: boxOverlaps(shapes.nodes),
    routes:
      routes ??
      routeDefects(
        shapes.edges,
        resolved.nodes,
        size,
        tolerance,
        distance,
        resolved.kinds,
      ),
  };
}

function hardCount(report: HardReport): number {
  return (
    contactLists(report)
      .flat()
      .filter((c) => c.band === "defect").length +
    report.viewport.length +
    report.overlaps.length +
    report.routes.length +
    report.lines.shared.length +
    report.constraints.filter(
      (c) => c.strength === "required" && c.holds === false,
    ).length
  );
}

/** Contact groups in the order used by full-report diagnostics. */
export function contactLists(report: ReturnType<typeof pairReport>) {
  return [
    report.labels.labels,
    report.labels.lines,
    report.labels.boxes,
    report.steps.labels,
    report.steps.boxes,
    report.steps.steps,
    report.lines.boxes,
  ];
}
