import type { Contact, LayoutReport } from "./quality.js";

const visit = (id: string) =>
  id.startsWith("node-step:") || id.startsWith("node-row-end:");

const guarded = (id: string) =>
  id.startsWith("label:") || id.startsWith("line:");

/** Visit numbers against boxes and other numbers stay diagnostic.
 * Routing and label placement both model the attached circles. */
export function isVisitContact({ a, b }: Contact): boolean {
  return (visit(a) || visit(b)) && !guarded(a) && !guarded(b);
}

/** Hard defects a layout choice weighs: all but visit-number contacts, which
 * only the step-number lists hold, and arrows that share a segment, which
 * layout does not yet try to avoid (#432). */
export function placementHard(
  report: Pick<LayoutReport, "hard"> &
    Partial<Pick<LayoutReport, "steps" | "lines">>,
): number {
  const visits = [
    ...(report.steps?.boxes ?? []),
    ...(report.steps?.steps ?? []),
  ].filter((c) => c.band === "defect" && isVisitContact(c)).length;
  return report.hard - visits - (report.lines?.shared.length ?? 0);
}
