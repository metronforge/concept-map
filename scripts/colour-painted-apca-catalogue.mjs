import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { apcaLc } from "../dist/color/apca.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const reports = new Map();
const summary = [];
function rgb(cell) {
  const channels = cell.split(", ").map(Number);
  if (
    channels.length !== 3 ||
    channels.some((c) => !Number.isFinite(c) || c < 0 || c > 1)
  )
    throw new Error(`Invalid encoded sRGB: ${cell}`);
  return channels;
}
for (const state of ["ghost", "current"]) {
  execFileSync(process.execPath, [
    `scripts/colour-${state}-catalogue.mjs`,
    "--check",
  ]);
  const paths = [
    ...globSync(`${root}/${state}/defaults/*.md`),
    ...globSync(`${root}/${state}/examples/**/*.md`),
    ...globSync(`${root}/${state}/book/*/{light,dark}.md`),
  ].sort();
  for (const path of paths) {
    const input = read(path);
    const cells = input
      .split("\n")
      .filter((line) => line.startsWith("| "))
      .map((line) =>
        line
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim()),
      );
    const headers = cells[0];
    const fgColumn = headers.indexOf(
      state === "ghost" ? "Painted RGB" : "Current foreground RGB",
    );
    const bgColumn = headers.indexOf(
      state === "ghost" ? "Ghost background RGB" : "Current background RGB",
    );
    if (
      headers[0] !== "Mark" ||
      fgColumn < 0 ||
      bgColumn < 0 ||
      cells.length < 3
    )
      throw new Error(`Unrecognized paint table: ${path}`);
    const rows = cells
      .slice(2)
      .map((row) => [
        row[0],
        apcaLc(rgb(row[fgColumn]), rgb(row[bgColumn])).toFixed(6),
      ]);
    const name = relative(root, path);
    const hash = createHash("sha256").update(input).digest("hex");
    reports.set(
      name,
      `# Painted APCA: ${name.replace(/\.md$/, "")}\n\nPaint input: \`${name}\` (SHA-256 \`${hash}\`).\n\nAPCA SA98G signed Lc, informational only. Computed from the input's nine-decimal encoded-sRGB channels; displayed to six decimals. See README for scope and precision.\n\n${table(["Mark", "APCA Lc (information only)"], rows)}\n`,
    );
    summary.push([name, rows.length]);
  }
}
const total = summary.reduce((sum, row) => sum + row[1], 0);
reports.set(
  "summary.md",
  `# Painted APCA inventory\n\n${summary.length} reports, ${total} mark/background cases. These repeat the basic ghost and current inventories; they are not independent colour samples.\n\n${table(["Report", "APCA rows"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/apca-painted/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text) throw new Error(`Stale painted APCA: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} painted APCA reports; ${total} informational rows.`,
);
