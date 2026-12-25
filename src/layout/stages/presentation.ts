import { placementHard } from "./visit-contacts.js";
import type { ResolvedMap } from "@metronforge/concept-map";
import type { LayoutReport } from "./quality.js";

/** Keep fixed geometry readable by moving conflicting arrow text to the panel. */
export function labelsInPanel(
  map: ResolvedMap,
  report: Pick<LayoutReport, "labels" | "steps">,
): boolean {
  return chooseLabelPresentation(map, report).presentation === "panel";
}

/** Apply the shared return-width rule to a fixed drawing's arrow contacts. */
export function chooseLabelPresentation(
  map: ResolvedMap,
  report: Pick<LayoutReport, "labels" | "steps">,
  width = 0,
  switchedAt?: number,
): PresentationChoice {
  const labelled = new Set(
    Object.entries(map.edges)
      .filter(([, edge]) => edge.label?.text)
      .map(([id]) => `label:${id}`),
  );
  const conflict = [
    ...report.labels.labels,
    ...report.labels.lines,
    ...report.labels.boxes,
    ...report.steps.labels,
  ].some(
    (contact) =>
      contact.band === "defect" &&
      (labelled.has(contact.a) || labelled.has(contact.b)),
  );
  return choosePresentation(
    { wide: { hard: Number(conflict) } },
    width,
    switchedAt,
  );
}

/** Internal choice state; widths are in em of the drawn arrow-label text. */
export interface PresentationChoice {
  presentation: "wide" | "narrow" | "panel";
  switchedAt?: number;
  keepPending?: boolean;
}

/**
 * Prefer clean wide geometry, then clean narrow geometry, then panel labels.
 * Omit narrow for hand drawings: they must never be laid out again.
 * The panel is a fallback, not a claim that non-label defects are repaired;
 * its visible geometry still needs an independent check.
 * Retain the first switch width until wide is clean and at least 1 em wider.
 */
export function choosePresentation(
  reports: {
    wide: Parameters<typeof placementHard>[0];
    narrow?: Parameters<typeof placementHard>[0];
  },
  width: number,
  switchedAt?: number,
): PresentationChoice {
  if (
    placementHard(reports.wide) === 0 &&
    (switchedAt === undefined || width >= switchedAt + 1)
  )
    return { presentation: "wide", switchedAt: undefined };
  return {
    presentation:
      reports.narrow && placementHard(reports.narrow) === 0
        ? "narrow"
        : "panel",
    switchedAt: switchedAt ?? width,
  };
}

type Report = Parameters<typeof placementHard>[0];

/** Only a real switch starts the return margin. While waiting for a narrower
 * drawing, keep clean wide labels visible and the request alive. */
export function chooseResponsive(
  wide: Report,
  excessPx: number,
  width: number,
  switchedAt: number | undefined,
  probe: (cachedOnly: boolean) => Report | "panel" | undefined,
): PresentationChoice {
  const fallback = choosePresentation({ wide }, width, switchedAt);
  const fits = excessPx <= 1;
  if (fits && fallback.presentation === "wide") return fallback;
  const candidate = probe(fits && placementHard(wide) === 0);
  const at = switchedAt ?? width;
  if (candidate && candidate !== "panel" && placementHard(candidate) === 0)
    return { presentation: "narrow", switchedAt: at };
  if (!fits && placementHard(wide) === 0 && candidate !== "panel")
    return { presentation: "wide", keepPending: true };
  return { presentation: "panel", switchedAt: at };
}
