import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { apcaLc } from "../dist/color/apca.js";
import { checkColors } from "../dist/color/check.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const reports = new Map();
const summary = [];
for (const path of [
  ...globSync(`${root}/defaults/*.md`),
  ...globSync(`${root}/examples/**/*.md`),
  ...globSync(`${root}/book/*/{light,dark}.md`),
].sort()) {
  const input = read(path);
  const theme = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(input)[1]);
  const report = checkColors(theme);
  const rows = report.metrics.contrasts.map((m) => [
    m.path,
    m.background,
    m.apcaLc.toFixed(9),
  ]);
  const name = relative(root, path);
  let lanes = {};
  if (name.startsWith("book/")) {
    const id = name.split("/")[1];
    lanes = JSON.parse(read(`${root}/book-input/${id}.json`)).lanes;
  } else if (name.startsWith("examples/")) {
    const mapPath = `${dirname(name)}/map.json`;
    lanes = JSON.parse(read(mapPath)).lanes ?? {};
  }
  for (const [id, lane] of Object.entries(lanes)) {
    const fg = parseHex(theme.layers[lane.layer], id);
    const bg = parseHex(theme.base.bg, "base.bg");
    const fill = bg.map((channel, i) => 0.06 * fg[i] + 0.94 * channel);
    rows.push([
      `lanes.${id}.text`,
      "lane fill (6% layer, 94% bg)",
      apcaLc(fg, fill).toFixed(9),
    ]);
  }
  const hash = createHash("sha256").update(input).digest("hex");
  reports.set(
    name,
    `# Informational APCA: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash}\`).\n\nAPCA SA98G (apca-w3 0.1.9), signed Lc; positive means dark foreground on light background. No APCA threshold or defect classification. See README for scope.\n\n${table(["Role", "Background", "APCA Lc (information only)"], rows)}\n`,
  );
  summary.push([name, rows.length]);
}
const total = summary.reduce((sum, row) => sum + row[1], 0);
reports.set(
  "summary.md",
  `# Informational APCA inventory\n\n${summary.length} reports, ${total} role/background cases. These repeat the opaque catalogue's contexts; they are not independent samples.\n\n${table(["Report", "APCA rows"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/apca/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text) throw new Error(`Stale APCA catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} APCA reports; ${total} informational role rows.`,
);
