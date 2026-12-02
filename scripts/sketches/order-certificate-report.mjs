import { writeFileSync } from "node:fs";
import { format } from "prettier";
import { rankTick } from "../../dist/layout/relations/sketch-ranks.js";

const code = (value) => `\`${value}\``;
export async function markdown(path, lines) {
  writeFileSync(
    path,
    await format(lines.join("\n") + "\n", { parser: "markdown" }),
  );
}

// Enumerate source pin pairs independently of solver drop metadata.
export function orders(source, boxes) {
  const rank = source.direction === "right" ? 0 : 1;
  const pins = source.layout.hints.filter((hint) => hint.kind === "pin");
  const matches = { withinRank: new Set(), rank: new Set() };
  for (const [i, a] of pins.entries())
    for (const b of pins.slice(i + 1)) {
      const within = rankTick(a.at[rank]) === rankTick(b.at[rank]);
      const axis = within ? 1 - rank : rank;
      const sign = Math.sign(a.at[axis] - b.at[axis]);
      const centre = (id) => boxes[id][axis] + boxes[id][axis + 2] / 2;
      if (sign && sign === Math.sign(centre(a.node) - centre(b.node)))
        matches[within ? "withinRank" : "rank"].add(
          sign < 0
            ? `sketch.${a.node}:${b.node}`
            : `sketch.${b.node}:${a.node}`,
        );
    }
  return matches;
}

export function certificateReport(
  path,
  {
    engineName,
    id,
    width,
    terminal,
    verdict,
    initial,
    joint,
    droppedOrders,
    lost,
    uncovered,
    records,
  },
) {
  return markdown(path, [
    `# Order certificates: ${engineName}, ${id}, ${width}`,
    "",
    `Terminal: ${terminal}. Mapping: ${verdict}.`,
    "",
    `Within-rank matches: ${initial.withinRank} → ${joint.withinRank}; rank matches: ${initial.rank} → ${joint.rank}.`,
    "",
    `Dropped order relations: ${droppedOrders.size}. Lost previously matching pairs: ${lost.length}; without a direct dropped-order record: ${uncovered.length}.`,
    "",
    "Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.",
    "",
    `Lost pairs: ${lost.map(code).join(", ") || "none"}.`,
    "",
    `Lost pairs without a direct drop: ${uncovered.map(code).join(", ") || "none"}.`,
    "",
    "Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.",
    "",
    "| Dropped relation | From | To | Checked positive cycle |",
    "| --- | --- | --- | --- |",
    ...records.map(
      ({ relation: r, cycle }) =>
        `| ${code(r.id)} | ${code(r.from)} | ${code(r.to)} | ${cycle.map(code).join(" → ")} |`,
    ),
  ]);
}
