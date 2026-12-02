import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { specialPaint } from "./colour-special-paint.mjs";
import { contrast } from "../dist/color/contrast.js";
import { apcaLc } from "../dist/color/apca.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
const hash = (text) => createHash("sha256").update(text).digest("hex");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const localCss = read("css/concept-map.css");
specialPaint(localCss, "cmap-");
const bookInput = read(`${root}/book-input/special-paint.json`);
const bookPaint = JSON.parse(bookInput);
const provenance = JSON.parse(read(`${root}/book-input/provenance.json`));
if (bookPaint.sha256 !== provenance.sources[bookPaint.source])
  throw new Error("Book special paint does not match source export");
specialPaint(bookPaint.css, "");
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
    status = bookPaint.colors[name.endsWith("/dark.md") ? "dark" : "light"];
    source = `Book input SHA-256: \`${hash(bookInput)}\`; stylesheet SHA-256: \`${bookPaint.sha256}\`.`;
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
  const accent = parseHex(theme.accent, "accent");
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
  for (const role of ["success", "fail"])
    measure(`code ${role} text`, parseHex(status[role], role), bg, 4.5);
  for (const [state, color] of [
    ["highlight / oknow / active callout", accent],
    ["failnow", fail],
  ]) {
    const fill = mix(color, node, 0.12);
    measure(`${state}: text`, fg, fill, 4.5);
    measure(`${state}: tag`, tag, fill, 4.5);
    measure(`${state}: stroke inside`, color, fill, 3);
    measure(`${state}: stroke outside`, color, bg, 3);
  }
  reports.set(
    name,
    `# Special paint: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash(input)}\`).\n\n${source}\n\nStatus inputs: success \`${status.success}\`, fail \`${status.fail}\`. Special node fill mixes 12% stroke with 88% node in encoded sRGB. Highlight, oknow and active callout share the accent fill and are one style case, not three samples. Isolated non-ghost nodes only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.\n\n${table(["Mark", "Painted RGB", "Background RGB", "WCAG ratio", "Minimum", "Result", "APCA Lc (information only)"], rows)}\n`,
  );
  summary.push([
    name,
    rows.length,
    rows.filter((r) => r[0].startsWith("code") && r[5] === "hard").length,
    rows.filter((r) => !r[0].startsWith("code") && r[5] === "hard").length,
  ]);
}
const total = summary.reduce((n, row) => n + row[1], 0);
reports.set(
  "summary.md",
  `# Special paint inventory\n\n${summary.length} reports, ${total} WCAG/APCA role/background cases. Repeated style contexts are not visible-object counts or independent colour samples.\n\n${table(["Report", "Rows", "Code text defects", "Special node defects"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/special/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text)
      throw new Error(`Stale special catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} special reports; ${total} WCAG and informational APCA rows.`,
);
