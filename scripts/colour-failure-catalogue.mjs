import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { ghostPaint } from "./colour-ghost-paint.mjs";
import { failurePaint } from "./colour-failure-paint.mjs";
import { contrast } from "../dist/color/contrast.js";
import { apcaLc } from "../dist/color/apca.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
const hash = (text) => createHash("sha256").update(text).digest("hex");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const localCss = read("css/concept-map.css");
failurePaint(localCss, "cmap-");
const localGhost = ghostPaint(localCss, "cmap-");
const bookInput = read(`${root}/book-input/failure-paint.json`);
const statusInput = read(`${root}/book-input/special-paint.json`);
const statusPaint = JSON.parse(statusInput);
const ghostInput = read(`${root}/book-input/ghost-paint.json`);
const ghostExport = JSON.parse(ghostInput);
const bookGhost = ghostPaint(ghostExport.css, "");
const bookPaint = JSON.parse(bookInput);
const provenance = JSON.parse(read(`${root}/book-input/provenance.json`));
if (
  [bookPaint, statusPaint, ghostExport].some(
    (paint) => paint.sha256 !== provenance.sources[paint.source],
  )
)
  throw new Error("Book special paint does not match source export");
failurePaint(bookPaint.css, "");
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
  let status;
  let source;
  if (isBook) {
    status = statusPaint.colors[name.endsWith("/dark.md") ? "dark" : "light"];
    source = `Book status SHA-256: \`${hash(statusInput)}\`; ghost SHA-256: \`${hash(ghostInput)}\`; failure input SHA-256: \`${hash(bookInput)}\`; stylesheet SHA-256: \`${bookPaint.sha256}\`.`;
  } else {
    const htmlPath =
      name.startsWith("examples/") && /\/local-(light|dark)\.md$/.test(name)
        ? `${dirname(name)}/index.html`
        : null;
    const html = htmlPath && globSync(htmlPath).length ? read(htmlPath) : "";
    const props = { ...defaults, ...properties(html) };
    status = { success: props.success, fail: props.fail };
    source = `Library CSS SHA-256: \`${hash(localCss)}\`.${html ? ` Host \`${htmlPath}\` SHA-256: \`${hash(html)}\`.` : " No local host overrides."}`;
  }
  const bg = parseHex(theme.base.bg, "base.bg");
  const node = parseHex(theme.base.node, "base.node");
  const fg = parseHex(theme.base.fg, "base.fg");
  const tag = parseHex(theme.base.mutedFg, "base.mutedFg");
  const border = parseHex(theme.base.border, "base.border");
  const opacity = isBook ? bookGhost : localGhost;
  const fail = parseHex(status.fail, "fail");
  const rows = [];
  const measure = (mark, paint, background, minimum) => {
    const ratio = contrast(paint, background);
    rows.push([
      mark,
      rgb(paint),
      rgb(background),
      number(ratio),
      minimum,
      ratio < minimum ? "hard" : "pass",
      apcaLc(paint, background).toFixed(6),
    ]);
  };
  for (const [mark, normalPaint, ghostPaint, alpha, minimum] of [
    ["text", fail, fg, opacity.text, 4.5],
    ["tag", tag, tag, opacity.tag, 4.5],
    ["stroke inside", fail, border, 1, 3],
    ["stroke outside", fail, border, 1, 3],
  ]) {
    const normalBackground = mark === "stroke outside" ? bg : node;
    const painted = mix(ghostPaint, bg, alpha);
    measure(`normal ${mark}`, normalPaint, normalBackground, minimum);
    measure(`ghost ${mark}`, painted, bg, minimum === 4.5 ? 2 : 1.3);
    const ghostRatio = contrast(painted, bg);
    const normalRatio = contrast(normalPaint, normalBackground);
    rows
      .at(-1)
      .push(number(normalRatio), ghostRatio < normalRatio ? "pass" : "hard");
  }
  reports.set(
    name,
    `# Persistent failure paint: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash(input)}\`).\n\n${source}\n\nFailure input: \`${status.fail}\`. Normal failure text and strokes use the failure colour. Ghosts restore foreground text and border strokes; text and tag retain their ghost opacities. RGB compositing uses encoded sRGB without hex rounding. See README for exclusions. APCA is informational; classifications use unrounded WCAG values.\n\n${table(
      [
        "Mark",
        "Painted RGB",
        "Background RGB",
        "WCAG ratio",
        "Minimum",
        "Result",
        "APCA Lc (information only)",
        "Normal ratio (ghost rows)",
        "Ghost < normal",
      ],
      rows.map((row) => (row.length === 7 ? [...row, "—", "—"] : row)),
    )}\n`,
  );
  summary.push([
    name,
    rows.length,
    rows.filter((r) => r[0].startsWith("normal") && r[5] === "hard").length,
    rows.filter((r) => r[0].startsWith("ghost") && r[5] === "hard").length,
    rows.filter((r) => r[8] === "hard").length,
  ]);
}
const total = summary.reduce((n, row) => n + row[1], 0);
reports.set(
  "summary.md",
  `# Persistent failure inventory\n\n${summary.length} reports, ${total} WCAG/APCA role/background cases. Repeated style contexts are not visible-object counts or independent colour samples.\n\n${table(["Report", "Rows", "Normal defects", "Ghost floor defects", "Ghost order defects"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/failure/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text)
      throw new Error(`Stale failure catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} failure reports; ${total} WCAG and informational APCA rows.`,
);
