import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { format } from "prettier";
import { checkColors } from "../dist/color/check.js";
import { contrast } from "../dist/color/contrast.js";
import { parseHex } from "../dist/color/hex.js";

// This inventory reads literal local custom properties, not the browser cascade.
const read = (path) => readFileSync(path, "utf8");
const root = "docs/evidence/colour/catalogue";
const css = read("css/concept-map.css");
const defaults = declarations(css.split("}")[0]);
if (!css.includes("fill: color-mix(in srgb, var(--c) 6%, var(--cmap-bg))"))
  throw new Error("Revisit lane backgrounds: the CSS mix changed");
const reports = new Map();
const summary = [];

function declarations(text) {
  return Object.fromEntries(
    [...text.matchAll(/--cmap-([\w-]+)\s*:\s*(#[\da-f]+)\s*;/gi)].map(
      ([, key, value]) => [key, value.toLowerCase()],
    ),
  );
}

function themeFrom(properties, ids) {
  return {
    base: Object.fromEntries(
      ["bg", "node", "fg", "mutedFg", "border"].map((key) => [
        key,
        properties[key === "mutedFg" ? "muted-fg" : key],
      ]),
    ),
    accent: properties.accent,
    layers: Object.fromEntries(
      ids.map((id) => [id, properties[`layer-${id}`] ?? properties.layer]),
    ),
  };
}

const number = (value) => value.toFixed(9);
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");

function record(name, theme, lanes, source) {
  const report = checkColors(theme);
  const contrasts = report.metrics.contrasts.map((m) => [
    m.path,
    m.background,
    number(m.ratio),
    m.minimum,
    m.ratio < m.minimum ? "hard" : "pass",
  ]);
  // Lane text currently uses the layer colour; the general checker treats
  // layers as meaningful lines (3:1), so catalogue the text's 4.5:1 separately.
  for (const [id, lane] of Object.entries(lanes)) {
    const layer = parseHex(theme.layers[lane.layer], `layers.${lane.layer}`);
    const bg = parseHex(theme.base.bg, "base.bg");
    const fill = bg.map((channel, i) => 0.06 * layer[i] + 0.94 * channel);
    const ratio = contrast(layer, fill);
    contrasts.push([
      `lanes.${id}.text`,
      "lane fill (6% layer, 94% bg)",
      number(ratio),
      4.5,
      ratio < 4.5 ? "hard" : "pass",
    ]);
  }
  const pairs = report.metrics.pairs.map((m) => [
    m.path,
    m.other,
    ...Object.values(m.distances).map(number),
    number(m.distance),
    m.vision,
    m.distance < 0.04 ? "hard" : m.distance < 0.06 ? "advice" : "pass",
  ]);
  const body = `# ${name}\n\nSource: ${source}.\n\n## Opaque roles\n\n\`\`\`json\n${JSON.stringify(theme, null, 2)}\n\`\`\`\n\n## Contrast\n\n${table(["Role", "Background", "WCAG ratio", "Minimum", "Result"], contrasts)}\n\n## Distinguishability\n\n${table(["Role", "Other", "Normal", "Protanopia", "Deuteranopia", "Tritanopia", "Worst ΔE", "Worst model", "Result"], pairs)}\n\n## Checker defects\n\n${table(
    ["Kind", "Severity", "Path", "Values"],
    report.defects.map((d) => [
      d.kind,
      d.severity,
      d.path,
      `\`${JSON.stringify(d.values)}\``,
    ]),
  )}\n`;
  reports.set(`${name}.md`, body);
  summary.push([
    name,
    Object.keys(theme.layers).length,
    contrasts.length,
    pairs.length,
    report.defects.filter((d) => d.severity === "hard").length,
  ]);
}

for (const mode of ["light", "dark"]) {
  record(
    `defaults/${mode}`,
    themeFrom(defaults, ["fallback"]),
    {},
    "`css/concept-map.css` (no dark override exists; both modes use these values)",
  );
}
const mapPaths = [
  ...globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  }),
].sort();
for (const path of mapPaths) {
  const map = JSON.parse(read(path));
  const directory = dirname(path);
  const html = [...globSync(`${directory}/index.html`)];
  const overrides = html.length ? declarations(read(html[0])) : {};
  const contexts = [["local", { ...defaults, ...overrides }]];
  if (!directory.startsWith("examples/frameworks/"))
    contexts.push(["comparison", defaults]);
  for (const [context, properties] of contexts) {
    for (const mode of ["light", "dark"]) {
      record(
        `${directory}/${context}-${mode}`,
        themeFrom(properties, Object.keys(map.layers)),
        map.lanes ?? {},
        `\`${path}\`; ${context === "comparison" ? "comparison page, library defaults" : html.length ? `literal overrides in \`${html[0]}\`` : "library defaults (no local colour overrides)"}; no dark override`,
      );
    }
  }
}

const counts = (map) => {
  const used = new Set();
  for (const collection of ["nodes", "lanes", "concepts"])
    for (const entry of Object.values(map[collection] ?? {}))
      if (entry.layer) used.add(entry.layer);
  return [
    Object.keys(map.layers).length,
    used.size,
    [...used].sort().join(", "),
  ];
};
const books = JSON.parse(read("test/fixtures/book-maps.json"));
reports.set(
  "layer-counts.md",
  `# Declared and used layers\n\nBook counts use the checked-in fixtures, not a fresh site export. Used means referenced by nodes, lanes or concept groups.\n\n${table(["Map source", "Declared", "Used", "Used ids"], [...mapPaths.map((path) => [path, ...counts(JSON.parse(read(path)))]), ...books.map(({ id, map }) => [`book fixture ${id}`, ...counts(map)])])}\n`,
);
reports.set(
  "summary.md",
  `# Local opaque colour inventory\n\nHard counts are checker defects; lane text findings are additional contrast rows in each report. Light and dark rows share colours because there are no local dark overrides.\n\n${table(["Report", "Layers", "Contrast rows", "Pair rows", "Hard defects"], summary)}\n`,
);
const bookThemes = JSON.parse(read(`${root}/book-input/themes.json`));
const bookInputs = [...globSync(`${root}/book-input/*.json`)]
  .filter(
    (path) =>
      !/\/(themes|provenance|ghost-paint|current-paint|frame-paint|special-paint|failure-paint|token-paint)\.json$/.test(
        path,
      ),
  )
  .sort()
  .map((path) => [path, JSON.parse(read(path))]);
const localReportCount = summary.length;
for (const [path, input] of bookInputs) {
  const id = path.split("/").at(-1).replace(".json", "");
  for (const mode of ["light", "dark"]) {
    const theme = bookThemes[mode];
    record(
      `book/${id}/${mode}`,
      {
        ...theme,
        layers: Object.fromEntries(
          input.declared.map((id) => [id, theme.layers[id]]),
        ),
      },
      input.lanes,
      `book \`${input.source}\`; frozen export \`${path}\` (hash \`${input.sha256}\`); book CSS roles, ${mode} theme`,
    );
  }
}
reports.set(
  "book/layer-counts.md",
  `# Book source map layers\n\nCounts use the read-only source export, not package fixtures. Used means referenced by nodes, lanes or concept groups.\n\n${table(
    ["Map source", "Declared", "Used", "Used ids"],
    bookInputs.map(([, input]) => [
      input.source,
      input.declared.length,
      input.used.length,
      input.used.join(", "),
    ]),
  )}\n`,
);
reports.set(
  "book/summary.md",
  `# Book opaque colour inventory\n\nOne report per map and theme. Hard counts are checker defects; lane text findings are additional contrast rows. The colours come from the book's own stylesheets, not the library defaults.\n\n${table(["Report", "Layers", "Contrast rows", "Pair rows", "Hard defects"], summary.slice(localReportCount))}\n`,
);
let rows = 0;
for (const [name, body] of reports) {
  const path = `${root}/${name}`;
  const formatted = await format(body, { parser: "markdown" });
  if (formatted.split("\n").length > 500)
    throw new Error(`Evidence exceeds 500 lines: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== formatted) throw new Error(`Stale catalogue: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, formatted);
  }
  rows += (body.match(/^\| /gm) ?? []).length;
}
console.log(
  `${summary.length} colour reports; ${summary.reduce((n, r) => n + r[2] + r[3], 0)} measured role/pair rows; ${mapPaths.length} example, ${books.length} book-fixture and ${bookInputs.length} book-source layer counts (${rows} table lines).`,
);
