import { table } from "./pattern-report.mjs";

export function patternGroups(rows) {
  const rejected = rows.filter((r) => r.reason === "route rejected");
  const other = rows.filter(
    (r) => !r.selected && r.reason !== "route rejected",
  );
  const selected = rows.filter((r) => r.selected);
  const rules = [
    ["Paths cross before spacing", (r) => r.beforeSpacing > 0],
    [
      "Spacing increases crossing count",
      (r) => r.afterSpacing > r.beforeSpacing,
    ],
    ["Opposite demands in a shared channel", (r) => r.opposite],
    ["No shared channel", (r) => r.channels === 0],
    ["At least one return/free arrow", (r) => r.returns > 0],
    ["At least one labelled arrow", (r) => r.labelled > 0],
    ["At least one endpoint lane change", (r) => r.laneChanges > 0],
    ["A box has fan-in or fan-out", (r) => r.fan],
  ];
  const key = (r) => `${r.engine}/${r.width}/${r.id}`;
  return [
    "# Candidate patterns and counterexamples",
    "",
    `The catalogue has ${rows.length} cases: ${rejected.length} routing rejections, ${other.length} later comparison losses, and ${selected.length} selected controls. Counts below are associations, not causal explanations or permission to change routing.`,
    "",
    ...table(
      [
        "Candidate feature",
        `Routing rejections (/${rejected.length})`,
        `Later losses (/${other.length})`,
        `Selected controls (/${selected.length})`,
      ],
      rules.map(([name, test]) => [
        name,
        rejected.filter(test).length,
        other.filter(test).length,
        selected.filter(test).length,
      ]),
    ),
    ...rules.flatMap(([name, test]) => [
      `## ${name}`,
      "",
      `Routing cases covered: ${rejected.filter(test).map(key).join(", ") || "none"}.`,
      "",
      `Routing exceptions: ${
        rejected
          .filter((r) => !test(r))
          .map(key)
          .join(", ") || "none"
      }.`,
      "",
      `Selected counterexamples: ${selected.filter(test).map(key).join(", ") || "none"}.`,
      "",
    ]),
    "## Next investigation",
    "",
    "Separate pre-spacing crossing cases from spacing-only increases, then locate each opposite-demand intersection relative to its join. A shared opposite demand somewhere in a map does not explain every crossing in that map. Channel widths, endpoint degrees, labels and box movement are retained in the case traces for a local comparison. Endpoint lane changes still need intermediate lane counts.",
    "",
    "No routing rule is proposed in this first pass. A code change needs one local rule explaining at least three cases, including the exceptions and successful controls. Broad features that also occur in selected drawings are insufficient by themselves.",
    "",
  ];
}
