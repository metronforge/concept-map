import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { currentPaint } from "./colour-current-paint.mjs";
import { ghostPaint } from "./colour-ghost-paint.mjs";
import { contrast } from "../dist/color/contrast.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const output = `${root}/current`;
const read = (path) => readFileSync(path, "utf8");
const hash = (text) => createHash("sha256").update(text).digest("hex");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const localCss = read("css/concept-map.css");
currentPaint(localCss, "cmap-");
const localAlpha = ghostPaint(localCss, "cmap-");
const bookPaint = JSON.parse(read(`${root}/book-input/current-paint.json`));
const bookGhost = JSON.parse(read(`${root}/book-input/ghost-paint.json`));
const provenance = JSON.parse(read(`${root}/book-input/provenance.json`));
for (const paint of [bookPaint, bookGhost]) {
  if (paint.sha256 !== provenance.sources[paint.source])
    throw new Error("Book paint does not match the source export");
}
currentPaint(bookPaint.css, "");
const bookAlpha = ghostPaint(bookGhost.css, "");
const mix = (fg, bg, amount) =>
  fg.map((channel, i) => amount * channel + (1 - amount) * bg[i]);
const number = (value) => value.toFixed(9);
const rgb = (value) => value.map(number).join(", ");
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const summary = [];
const reports = new Map();
for (const path of [
  ...globSync(`${root}/defaults/*.md`),
  ...globSync(`${root}/examples/**/*.md`),
  ...globSync(`${root}/book/*/{light,dark}.md`),
].sort()) {
  const isBook = path.includes("/book/");
  const alpha = isBook ? bookAlpha : localAlpha;
  const input = read(path);
  const theme = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(input)[1]);
  const { bg, node, fg, mutedFg, border } = Object.fromEntries(
    Object.entries(theme.base).map(([key, hex]) => [key, parseHex(hex, key)]),
  );
  const accent = parseHex(theme.accent, "accent");
  const fill = mix(accent, node, 0.1);
  const rows = [];
  const measure = (mark, foreground, background, normal, ghost, minimum) => {
    const current = contrast(foreground, background);
    rows.push([
      mark,
      rgb(foreground),
      rgb(background),
      number(current),
      minimum,
      current < minimum ? "hard" : "pass",
      number(normal),
      normal <= current ? "pass" : "hard",
      ghost === null ? "n/a" : number(ghost),
      ghost === null ? "n/a" : ghost < normal ? "pass" : "hard",
    ]);
  };
  measure(
    "node text",
    fg,
    fill,
    contrast(fg, node),
    contrast(mix(fg, bg, alpha.text), bg),
    4.5,
  );
  measure(
    "node tag",
    mutedFg,
    fill,
    contrast(mutedFg, node),
    contrast(mix(mutedFg, bg, alpha.tag), bg),
    4.5,
  );
  measure(
    "edge stroke",
    accent,
    bg,
    contrast(mutedFg, bg),
    contrast(mix(mutedFg, bg, alpha.edge), bg),
    3,
  );
  for (const [id, hex] of Object.entries(theme.layers)) {
    const layer = parseHex(hex, id);
    measure(
      `node stroke (${id}), inside`,
      accent,
      fill,
      contrast(layer, node),
      contrast(border, bg),
      3,
    );
    measure(
      `node stroke (${id}), outside`,
      accent,
      bg,
      contrast(layer, bg),
      contrast(border, bg),
      3,
    );
  }
  measure("badge text", bg, accent, contrast(fg, bg), null, 4.5);
  // The badge stroke touches the map background outside; inside it shares
  // the badge fill in current mode, so no separate interior boundary exists.
  measure("badge stroke, outside", accent, bg, contrast(mutedFg, bg), null, 3);
  const name = relative(root, path);
  const body = `# Current paint: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash(input)}\`).\n\n${isBook ? "Book" : "Library"} CSS SHA-256: \`${isBook ? bookPaint.sha256 : hash(localCss)}\`.\n\nCurrent node fill RGB: ${rgb(fill)} (10% accent, 90% node, encoded sRGB). Each row checks current WCAG contrast and normal ≤ current. Ghost < normal is repeated for comparable marks; badges have no ghost style. Classification uses unrounded values. See the README for scope.\n\n${table(["Mark", "Current foreground RGB", "Current background RGB", "Current ratio", "Minimum", "Contrast result", "Normal ratio", "Normal ≤ current", "Ghost ratio", "Ghost < normal"], rows)}\n`;
  reports.set(name, body);
  summary.push([
    name,
    rows.length,
    rows.filter((row) => row[5] === "hard").length,
    rows.filter((row) => row[7] === "hard").length,
  ]);
}
const total = summary.reduce((sum, row) => sum + row[1], 0);
reports.set(
  "summary.md",
  `# Current inventory\n\n${summary.length} reports, ${total} measured mark cases. Counts describe role/background combinations, not visible objects or scenario visits. Repeated themes are not independent samples.\n\n${table(["Report", "Marks", "Current contrast defects", "Normal ≤ current defects"], summary)}\n`,
);
for (const [name, body] of reports) {
  const path = `${output}/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text)
      throw new Error(`Stale current catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${summary.length} current reports; ${total} measured marks (${2 * total} current contrast/order checks).`,
);
