import type { Contact, LayoutReport } from "./quality.js";

const visit = (id: string) =>
  id.startsWith("node-step:") || id.startsWith("node-row-end:");

/** A contact of a node's visit number with anything but a label. `check()`
 * reports these, but layout does not yet reserve room for visit numbers at
 * the displayed text size, so it does not choose between drawings on them. */
export function isVisitContact({ a, b }: Contact): boolean {
  return (
    (visit(a) || visit(b)) && !a.startsWith("label:") && !b.startsWith("label:")
  );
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
