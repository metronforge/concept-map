import { contactLists, type HardReport } from "../stages/hard-check.js";

/** Situation identities omit depth and distance, which are descriptive. */
export function hardIdentities(report: HardReport): Set<string> {
  const contacts = contactLists(report).flatMap((group, i) =>
    group.flatMap(({ a, b, band }) => (band === "defect" ? [[i, a, b]] : [])),
  );
  const routes = report.routes.map((route) => [
    "route",
    route.edge,
    route.kind,
    route.kind === "detached"
      ? route.end
      : route.kind === "penetrates"
        ? route.node
        : undefined,
  ]);
  return new Set(
    [
      ...contacts,
      ...report.viewport.map((id) => ["viewport", id]),
      ...report.overlaps.map(({ pair }) => ["overlap", ...pair]),
      ...report.lines.shared.map(({ a, b }) => ["shared", a, b]),
      ...report.constraints.flatMap((rule) =>
        rule.strength === "required" && rule.holds === false
          ? [["required", rule.kind, "path" in rule ? rule.path : rule.message]]
          : [],
      ),
      ...routes,
    ].map((entry) => JSON.stringify(entry)),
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
