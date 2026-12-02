import assert from "node:assert/strict";
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { format } from "prettier";
import { checkColors } from "../dist/color/index.js";
import { contrast } from "../dist/color/contrast.js";
import { parseHex } from "../dist/color/hex.js";

const read = (path) => readFileSync(path, "utf8");
const input = ".cache/colour/archive/docs/evidence/colour/catalogue/book-input";
const book = JSON.parse(read(`${input}/themes.json`));
const maps = globSync(`${input}/[0-9]*.json`)
  .sort()
  .map((path) => JSON.parse(read(path)));
const examples = globSync("examples/**/map.json", {
  exclude: ["**/node_modules/**"],
}).sort();
const declarations = (text) =>
  Object.fromEntries(
    [...text.matchAll(/--cmap-([\w-]+)\s*:\s*(#[\da-f]+)\s*;/gi)].map(
      ([, key, value]) => [key, value.toLowerCase()],
    ),
  );
const css = read("css/concept-map.css");
assert.ok(
  css.includes("fill: color-mix(in srgb, var(--c) 6%, var(--cmap-bg))"),
  "Revisit lane fill formula",
);
const defaults = declarations(css.split("}")[0]);
const localTheme = (properties, ids) => ({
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
});
const local = [{ theme: localTheme(defaults, ["fallback"]), lanes: {} }];
for (const path of examples) {
  const map = JSON.parse(read(path));
  const html = `${dirname(path)}/index.html`;
  const overrides = globSync(html).length ? declarations(read(html)) : {};
  const contexts = [{ ...defaults, ...overrides }];
  if (!path.startsWith("examples/frameworks/")) contexts.push(defaults);
  for (const properties of contexts)
    local.push({
      theme: localTheme(properties, Object.keys(map.layers)),
      lanes: map.lanes ?? {},
    });
}
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const count = (rows, predicate) =>
  `${rows.filter(predicate).length} out of ${rows.length}`;
const findings = [];
for (const mode of ["light", "dark"]) {
  for (const [name, contexts] of [
    [
      "book",
      maps.map((map) => ({
        theme: {
          ...book[mode],
          layers: Object.fromEntries(
            map.declared.map((id) => [id, book[mode].layers[id]]),
          ),
        },
        lanes: map.lanes,
      })),
    ],
    ["local (including defaults)", local],
  ]) {
    const reports = contexts.map(({ theme }) => checkColors(theme));
    const pairs = reports.flatMap((report) => report.metrics.pairs);
    for (const [kind, selected] of [
      ["layer–accent", pairs.filter((pair) => pair.other === "accent")],
      ["layer–layer", pairs.filter((pair) => pair.other !== "accent")],
    ]) {
      const add = (finding, predicate) =>
        findings.push([
          `${name} ${mode}`,
          `${kind} ${finding}`,
          count(selected, predicate),
        ]);
      add("hard", (pair) => pair.distance < 0.04);
      add(
        "advice only",
        (pair) => pair.distance >= 0.04 && pair.distance < 0.06,
      );
      add(
        "hard only under simulation",
        (pair) => pair.distances.normal >= 0.04 && pair.distance < 0.04,
      );
      for (const vision of ["protanopia", "deuteranopia", "tritanopia"])
        add(
          `hard under ${vision} alone`,
          (pair) =>
            pair.distances[vision] < 0.04 &&
            Object.entries(pair.distances).every(
              ([model, distance]) => model === vision || distance >= 0.04,
            ),
        );
    }
    const lanes = contexts.flatMap(({ theme, lanes }) =>
      Object.values(lanes).map(({ layer }) => {
        const color = parseHex(theme.layers[layer], `layers.${layer}`);
        const bg = parseHex(theme.base.bg, "base.bg");
        return contrast(
          color,
          bg.map((channel, i) => 0.06 * color[i] + 0.94 * channel),
        );
      }),
    );
    findings.push([
      `${name} ${mode}`,
      "lane text below 4.5:1",
      count(lanes, (ratio) => ratio < 4.5),
    ]);
    const contrasts = reports.flatMap((report) => report.metrics.contrasts);
    findings.push([
      `${name} ${mode}`,
      "opaque role contrast below its minimum",
      count(contrasts, (m) => m.ratio < m.minimum),
    ]);
    findings.push([
      `${name} ${mode}`,
      "contexts with more than six declared layers",
      count(contexts, ({ theme }) => Object.keys(theme.layers).length > 6),
    ]);
  }
}
const layers = [];
const used = (map) => [
  ...new Set(
    ["nodes", "lanes", "concepts"].flatMap((key) =>
      Object.values(map[key] ?? {})
        .map((entry) => entry.layer)
        .filter(Boolean),
    ),
  ),
];
for (const [name, inventory] of [
  [
    "examples",
    examples.map((path) => {
      const map = JSON.parse(read(path));
      return { declared: Object.keys(map.layers), used: used(map) };
    }),
  ],
  ["book source", maps],
]) {
  for (const field of ["declared", "used"]) {
    const values = inventory.map((map) => map[field].length);
    for (const n of [...new Set(values)].sort((a, b) => a - b))
      layers.push([
        name,
        field,
        `exactly ${n}`,
        count(values, (value) => value === n),
      ]);
    layers.push([name, field, "at most four", count(values, (n) => n <= 4)]);
    layers.push([name, field, "more than six", count(values, (n) => n > 6)]);
  }
}
const defaultReport = checkColors(local[0].theme);
const defaultPair = defaultReport.metrics.pairs[0];
assert.deepEqual(
  defaultReport.defects.map(({ kind, severity }) => [kind, severity]),
  [["indistinct", "hard"]],
);
const report = await format(
  `# Colour findings and palette measurements

The raw catalogue and its original research scripts are preserved on
\`archive/colour-catalogue-140\`, commit \`040827a\`. They are deliberately excluded
from this branch. The frozen book inputs record stylesheet and map hashes in
\`book-input/provenance.json\`; the site checkout was read only. These are source
colour measurements, not a deployed-site or browser-cascade audit.

## Reproduce

From the repository root, restore only the archived inputs to the ignored cache:

\`\`\`sh
mkdir -p .cache/colour/archive
git archive 040827a docs/evidence/colour/catalogue/book-input | tar -x -C .cache/colour/archive
npm run build
node scripts/colour-findings.mjs --check
node scripts/colour-palette.mjs --check
node scripts/colour-palette-comparison.mjs --check
npm run size
\`\`\`

Omit \`--check\` to update the corresponding summary, never the raw catalogue.
\`scripts/colour-findings.mjs\` reproduces every number in the two tables below
and the default defect. It reads the archived book inputs and current local
examples and CSS. To inspect historical raw rows, use \`git show
040827a:docs/evidence/colour/catalogue/patterns/opaque.md\` and
\`git show 040827a:docs/evidence/colour/catalogue/patterns/layers.md\`.
The archive also holds the painted-state reports and their reproduction scripts;
those broader research inventories are not required by these summaries.

## Counted findings

Counts are role-pair cases repeated across map, host and theme contexts, not
independent colours, readers or visible-object counts. Local includes defaults,
standalone examples and comparison hosts; light and dark reuse the same colours
because these hosts have no dark override. Book themes have separate colours.
Lane text is checked against its 6% layer / 94% background fill in encoded sRGB.

${table(["Context", "Finding", "Affected cases"], findings)}

Hard means worst OKLab distance below 0.04; advice only is 0.04 to below 0.06.
Simulation-only hard pairs pass the normal-vision hard band, but may fail under
several simulations. A failure under one simulation alone passes the hard band
under normal vision and both other simulations. No checker bands were changed.

Book lane text contrast fails in 0 out of 67 cases per theme. The main problem
is colour confusion: book layer–accent failures occur under deuteranopia alone
in light and tritanopia alone in dark. Many layer–layer hard failures also pass
normal vision. Normal text contrast therefore cannot stand in for these checks.

## Layer counts

Each source map is counted once. Used means referenced by nodes, lanes or
concept groups. Book fixtures are not counted again alongside source maps.

${table(["Inventory", "Layers", "Range", "Affected maps"], layers)}

All examples and most book maps use at most four layers, making four-layer
separation the priority. The generator still measures the larger counts.

## Known default defect

The library fallback \`#526a8a\` and accent \`#285bb5\` have exactly one hard
checker defect, \`indistinct\`, and no others. The same defaults apply in both
modes. Their four distances, reproduced by \`scripts/colour-findings.mjs\`, are:

${table(["Normal", "Protanopia", "Deuteranopia", "Tritanopia", "Worst model"], [[...Object.values(defaultPair.distances).map((n) => n.toFixed(9)), defaultPair.vision]])}

A unit test pins this defect. Replacing the CSS defaults is separate work.

## Generated results and scope

[Palette measurements](palette.md), produced by \`scripts/colour-palette.mjs\`,
cover two through eight layers with and without one fixed layer, plus one-layer
fixed-accent fallback candidates. [Book comparison](palette-comparison.md),
produced by \`scripts/colour-palette-comparison.mjs\`, covers two through six
layers under all four vision models, with generated and exact book accents.
That script reads the same archived theme inputs. Gzip size comes from
\`npm run size\`; the colour entry has its own limit.

APCA was removed for licence reasons; WCAG contrast is the only contrast
measure. Lane-label rendering, CSS defaults and SVG remain unchanged. Combined
painted states and route-dependent token contrast are outside this task.
`,
  { parser: "markdown" },
);
assert.ok(report.split("\n").length <= 500);
const path = "docs/evidence/colour/README.md";
if (process.argv.includes("--check"))
  assert.equal(read(path), report, `${path} is stale`);
else writeFileSync(path, report);
console.log(
  `Colour findings: ${findings.length} counts, ${layers.length} layer distributions, one pinned default defect`,
);
