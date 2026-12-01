// Table construction is kept separate from the routing trace and its assertions.
const json = (value) => JSON.stringify(value);
const n = (value) => Number(value.toFixed(2));
export const table = (header, rows) => [
  `| ${header.join(" | ")} |`,
  `| ${header.map(() => "---").join(" | ")} |`,
  ...rows.map(
    (row) =>
      `| ${row.map((v) => String(v).replaceAll("|", "\\|")).join(" | ")} |`,
  ),
  "",
];
export function caseReport({
  name,
  id,
  row,
  choice,
  detail,
  rawBefore,
  rawAfter,
  beforeSpacing,
  afterSpacing,
  moves,
  degrees,
  source,
  edges,
  returns,
  trace,
  result,
}) {
  return [
    `# ${id}: ${name}, ${row.width}`,
    "",
    `Selection: ${choice.variant}; stage/losing measure: ${row.reason}. ${detail}.`,
    "",
    `Reserved fallback → proposal crossings: ${rawBefore} → ${rawAfter}. Independent paths → spaced paths: ${beforeSpacing} → ${afterSpacing}.`,
    "",
    "## Boxes",
    "",
    ...table(
      ["Box", "In/out degree", "Lane", "Original box", "Joint box", "Move"],
      moves.map((m) => [
        m.node,
        degrees(m.node).join("/"),
        source.nodes[m.node].lane ?? "none",
        json(m.before),
        json(m.after),
        n(m.distance),
      ]),
    ),
    "## Arrows",
    "",
    ...table(
      [
        "Arrow",
        "Endpoints",
        "Return/free",
        "Labels",
        "Endpoint lane change",
        "Unspaced points",
        "Spaced points",
      ],
      edges.map(([edge, e]) => [
        edge,
        `${e.from} → ${e.to}`,
        returns.includes(edge),
        e.label ? 1 : 0,
        source.nodes[e.from]?.lane !== source.nodes[e.to]?.lane,
        json(trace.unspaced.find((r) => r.id === edge).points),
        json(result.edges[edge].points),
      ]),
    ),
    "## Shared channels before spacing",
    "",
    ...table(
      [
        "Channel",
        "Axis",
        "Coordinate",
        "Run",
        "Width in ticks",
        "Arrows",
        "Opposite demands",
      ],
      trace.channels.map((c) => [
        c.index,
        c.axis,
        c.coordinate,
        `${c.start}..${c.end}`,
        c.widthTicks,
        c.edges.join(", "),
        c.oppositePairs.join("; ") || "none",
      ]),
    ),
    "## Crossings by arrow pair",
    "",
    ...table(
      [
        "Arrows",
        "Kind",
        "Unspaced intersections",
        "Spaced intersections",
        "Opposed channels",
      ],
      trace.pairs.map((p) => [
        p.edges.join(" / "),
        p.kind,
        json(p.before),
        json(p.after),
        p.channels.join(", ") || "none",
      ]),
    ),
  ];
}

export function catalogueReport(rows) {
  return [
    "# Joint drawing cases and controls",
    "",
    "One row per map, engine and width, including selected controls. Linked traces cover all losses and all crossing increases. Counts of independent/spaced crossings exclude label reservation; reserved counts use the production safety baseline.",
    "",
    ...table(
      [
        "Engine",
        "Width",
        "Map",
        "Selected",
        "Reason",
        "Reserved crossings",
        "Unspaced → spaced",
        "Return/free",
        "Labels",
        "Lane changes",
        "Fan",
        "Opposed",
        "Channels",
        "Max move",
      ],
      rows.map((r) => [
        r.engine,
        r.width,
        !r.selected ||
        r.rawAfter > r.rawBefore ||
        r.afterSpacing > r.beforeSpacing
          ? `[${r.id}](${r.engine}/${r.width}/${r.id}.md)`
          : r.id,
        r.selected,
        r.reason,
        `${r.rawBefore} → ${r.rawAfter}`,
        `${r.beforeSpacing} → ${r.afterSpacing}`,
        r.returns,
        r.labelled,
        r.laneChanges,
        r.fan,
        r.opposite,
        r.channels,
        r.maxMove,
      ]),
    ),
  ];
}
