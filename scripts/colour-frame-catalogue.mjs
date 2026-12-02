import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { framePaint } from "./colour-frame-paint.mjs";
import { contrast } from "../dist/color/contrast.js";
import { apcaLc } from "../dist/color/apca.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
const hash = (text) => createHash("sha256").update(text).digest("hex");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const localCss = read("css/concept-map.css");
framePaint(localCss, "cmap-");
const bookInput = read(`${root}/book-input/frame-paint.json`);
const bookPaint = JSON.parse(bookInput);
const provenance = JSON.parse(read(`${root}/book-input/provenance.json`));
if (bookPaint.sha256 !== provenance.sources[bookPaint.source])
  throw new Error("Book frame paint does not match source export");
framePaint(bookPaint.css, "");
const properties = (css) =>
  Object.fromEntries(
    [...css.matchAll(/--cmap-([\w-]+)\s*:\s*(#[\da-f]+)\s*;/gi)].map(
      ([, key, value]) => [key, value],
    ),
  );
const defaults = properties(localCss.split("}")[0]);
const mix = (fg, bg, amount) =>
  fg.map((c, i) => amount * c + (1 - amount) * bg[i]);
const number = (n) => n.toFixed(9);
const rgb = (channels) => channels.map(number).join(", ");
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
  const name = relative(root, path);
  const isBook = name.startsWith("book/");
  let frameHex;
  let source;
  if (isBook) {
    frameHex = bookPaint.colors[name.endsWith("/dark.md") ? "dark" : "light"];
    source = `Book frame input SHA-256: \`${hash(bookInput)}\`; stylesheet SHA-256: \`${bookPaint.sha256}\`.`;
  } else {
    const htmlPath =
      name.startsWith("examples/") && /\/local-(light|dark)\.md$/.test(name)
        ? `${dirname(name)}/index.html`
        : null;
    const html = htmlPath && globSync(htmlPath).length ? read(htmlPath) : "";
    frameHex = { ...defaults, ...properties(html) }.frame;
    source = `Library CSS SHA-256: \`${hash(localCss)}\`.${html ? ` Host \`${htmlPath}\` SHA-256: \`${hash(html)}\`.` : " No local host overrides."}`;
  }
  const bg = parseHex(theme.base.bg, "base.bg");
  const text = parseHex(theme.base.mutedFg, "base.mutedFg");
  const frame = parseHex(frameHex, "frame");
  const stroke = mix(frame, bg, 0.4);
  const rows = [];
  for (const [mark, normal, minimum, floor] of [
    ["text", text, 4.5, 2],
    ["stroke", stroke, 3, 1.3],
  ]) {
    const normalRatio = contrast(normal, bg);
    for (const [state, paint, threshold] of [
      ["normal", normal, minimum],
      ["ghost", mix(normal, bg, 0.25), floor],
    ]) {
      const ratio = contrast(paint, bg);
      rows.push([
        `${state} frame ${mark}`,
        rgb(paint),
        rgb(bg),
        number(ratio),
        threshold,
        ratio < threshold ? "hard" : "pass",
        apcaLc(paint, bg).toFixed(6),
        state === "ghost" ? (ratio < normalRatio ? "pass" : "hard") : "n/a",
      ]);
    }
  }
  reports.set(
    name,
    `# Frame paint: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash(input)}\`).\n\n${source}\n\nFrame colour: \`${frameHex}\`. Border mixes 40% frame with 60% background; ghost group composites at 25% opacity onto background, in encoded sRGB. No fill is painted. APCA is informational; classifications use unrounded WCAG values. See README for scope.\n\n${table(["Mark", "Painted RGB", "Background RGB", "WCAG ratio", "Minimum", "Result", "APCA Lc (information only)", "Ghost < normal"], rows)}\n`,
  );
  summary.push([
    name,
    rows.length,
    rows.filter((r) => r[0].startsWith("normal") && r[5] === "hard").length,
    rows.filter((r) => r[0].startsWith("ghost") && r[5] === "hard").length,
    rows.filter((r) => r[7] === "hard").length,
  ]);
}
const total = summary.reduce((n, row) => n + row[1], 0);
reports.set(
  "summary.md",
  `# Frame inventory\n\n${summary.length} reports, ${total} role/background cases. These are potential style cases in repeated themes, not counts of visible frames or scenario visits.\n\n${table(["Report", "Rows", "Normal contrast defects", "Ghost floor defects", "Ghost order defects"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/frame/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text) throw new Error(`Stale frame catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} frame reports; ${total} WCAG and informational APCA rows.`,
);
