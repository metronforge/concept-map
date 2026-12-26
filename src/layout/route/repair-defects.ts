import { contactLists, type HardReport } from "../stages/hard-check.js";

/** Situation identities omit depth and distance, which are descriptive. */
export function hardIdentities(report: HardReport, labels = true): Set<string> {
  const contacts = contactLists(report).flatMap((group, i) =>
    group.flatMap(({ a, b, band }) =>
      band === "defect" &&
      (labels || ![a, b].some((id) => id.startsWith("label:")))
        ? [[i, a, b]]
        : [],
    ),
  );
  return new Set(
    [
      ...contacts,
      ...report.viewport.flatMap((id) =>
        labels || !id.startsWith("label:") ? [["viewport", id]] : [],
      ),
      ...report.overlaps.map(({ pair }) => ["overlap", ...pair]),
      ...report.lines.shared.map(({ a, b }) => ["shared", a, b]),
      ...report.constraints.flatMap((rule) =>
        rule.strength === "required" && rule.holds === false
          ? [["required", rule.kind, "path" in rule ? rule.path : rule.message]]
          : [],
      ),
    ]
      .map((entry) => JSON.stringify(entry))
      .concat(report.routes.map(routeDefectId)),
  );
}

export function labelContactKey({
  a,
  b,
}: HardReport["labels"]["lines"][number]) {
  return JSON.stringify([a, b]);
}

export function labelContactsOf(report: HardReport) {
  return [...report.labels.lines, ...report.labels.boxes];
}

export function routeDefectId(route: HardReport["routes"][number]) {
  return JSON.stringify([
    "route",
    route.edge,
    route.kind,
    route.kind === "detached"
      ? route.end
      : route.kind === "penetrates"
        ? route.node
        : undefined,
  ]);
}
