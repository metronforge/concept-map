import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const inventories = {
  ghost: [
    ["ghost floor", "Floor result", "Ghost ratio"],
    ["ghost < normal", "Order result", "Ghost ratio"],
  ],
  current: [
    ["current contrast", "Contrast result", "Current ratio"],
    ["normal ≤ current", "Normal ≤ current", "Current ratio"],
  ],
  frame: [
    ["contrast or ghost floor", "Result", "WCAG ratio"],
    ["ghost < normal", "Ghost < normal", "WCAG ratio"],
  ],
  special: [["contrast", "Result", "WCAG ratio"]],
  token: [["disk contrast", "Result", "WCAG ratio"]],
  failure: [
    ["contrast or ghost floor", "Result", "WCAG ratio"],
    ["ghost < normal", "Ghost < normal", "WCAG ratio"],
  ],
};
let count = 0;
for (const [inventory, checks] of Object.entries(inventories)) {
  execFileSync(process.execPath, [
    `scripts/colour-${inventory}-catalogue.mjs`,
    "--check",
  ]);
  const groups = new Map();
  const paths = [
    ...globSync(`${root}/${inventory}/defaults/*.md`),
    ...globSync(`${root}/${inventory}/examples/**/*.md`),
    ...globSync(`${root}/${inventory}/book/*/{light,dark}.md`),
  ].sort();
  if (paths.length === 0) throw new Error(`Empty ${inventory} inventory`);
  for (const path of paths) {
    const context = `${path.includes("/book/") ? "book" : "local (including defaults)"} ${path.endsWith("dark.md") ? "dark" : "light"}`;
    const cells = read(path)
      .split("\n")
      .filter((line) => line.startsWith("| "))
      .map((line) =>
        line
          .split("|")
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const headers = cells[0];
    if (headers?.[0] !== "Mark" || cells.length < 3)
      throw new Error(`Unrecognized paint table: ${path}`);
    for (const [check, resultHeader, ratioHeader] of checks) {
      const resultColumn = headers.indexOf(resultHeader);
      const ratioColumn = headers.indexOf(ratioHeader);
      if (resultColumn < 0 || ratioColumn < 0)
        throw new Error(`Missing columns: ${path}`);
      for (const row of cells.slice(2)) {
        if (
          inventory === "failure" &&
          check === "ghost < normal" &&
          row[0].startsWith("normal ")
        ) {
          if (row[resultColumn] !== "—")
            throw new Error(`Unexpected normal failure order check: ${path}`);
          continue;
        }
        const result = row[resultColumn];
        if (inventory === "token" && result === "information") {
          if (row[headers.indexOf("Minimum")] !== "—")
            throw new Error(`Unexpected token information threshold: ${path}`);
          continue;
        }
        if (result === "n/a") continue;
        if (result !== "pass" && result !== "hard")
          throw new Error(`Unrecognized result: ${path}`);
        const ratio = Number(row[ratioColumn]);
        if (!Number.isFinite(ratio) || ratio < 1 || ratio > 21)
          throw new Error(`Invalid contrast ratio: ${path}`);
        // Pool declared layer/lane IDs, keeping inside and outside separate.
        const mark = row[0].replace(/ \([^)]*\)/g, "");
        const key = JSON.stringify([context, mark, check]);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ result, ratio });
      }
    }
  }
  const rows = [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([key, entries]) => [
      ...JSON.parse(key),
      `${entries.filter((e) => e.result === "hard").length} out of ${entries.length}`,
      Math.min(...entries.map((e) => e.ratio)).toFixed(9),
      Math.max(...entries.map((e) => e.ratio)).toFixed(9),
    ]);
  count += rows.length;
  const body = `# Counted ${inventory} paint findings\n\nGenerated only from the checked ${inventory} inventory. Counts are eligible role/background cases across repeated map, host and theme contexts, not visible objects, reachable scenario visits or independent colour samples. Layer and lane IDs are pooled within each mark; inside and outside strokes remain separate. Local light/dark repeat the same colours.\n\n${table(["Context", "Mark", "Check", "Affected cases", "Smallest painted ratio", "Largest painted ratio"], rows)}\n\nRatios show the painted state's WCAG contrast, including on order rows; they are not differences between states. Classifications come from the source report's unrounded checks, not these nine-decimal display values. Non-applicable order checks are excluded. Current reports repeat some ghost comparisons; those repeats are excluded here. Frame normal contrast and ghost floors retain separate marks. APCA has no acceptance threshold and is not counted as a defect.\n\nThis report preserves the source inventory's scope and exclusions. It does not combine inventories into one defect total or claim coverage of persistent failure overrides, combined states, tokens, overlapping marks or other surfaces. No checker, CSS or generator decisions change.\n`;
  const path = `${root}/patterns/${inventory}.md`;
  const tokenBody = `# Counted token paint findings

Generated only from the checked token inventory. Counts are eligible disk/outline cases across repeated map, host and theme contexts, not visible tokens, animation frames or independent colour samples. Normal and failure disks remain separate. Local light/dark repeat the same colours.

${table(["Context", "Mark", "Check", "Affected cases", "Smallest painted ratio", "Largest painted ratio"], rows)}

Classifications come from the source report's unrounded 3:1 disk/outline checks, not these nine-decimal display values. The decorative glow/map and outline/glow rows have no acceptance threshold and are excluded from defect counts. APCA is informational and is not counted as a defect.

This report preserves the isolated map-background scope of the token inventory. It does not prove contrast along routes, distinguishability of normal and failure colours, or coverage of combined states and overlapping marks. It does not combine inventories into one defect total. No checker, CSS or generator decisions change.
`;
  const text = await format(
    inventory === "token"
      ? tokenBody
      : inventory === "failure"
        ? body.replace("persistent failure overrides, ", "")
        : body,
    { parser: "markdown" },
  );
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text) throw new Error(`Stale painted patterns: ${path}`);
  } else {
    mkdirSync(`${root}/patterns`, { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${Object.keys(inventories).length} painted pattern reports; ${count} role/check finding counts.`,
);
