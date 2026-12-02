import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { ghostPaint } from "./colour-ghost-paint.mjs";
import { currentPaint } from "./colour-current-paint.mjs";
import { specialPaint } from "./colour-special-paint.mjs";
import { failurePaint } from "./colour-failure-paint.mjs";
import { tokenPaint } from "./colour-token-paint.mjs";
import { framePaint } from "./colour-frame-paint.mjs";
import { format } from "prettier";

// The external checkout is read only. Only the small inventory is written here.
const book = resolve(
  process.argv[2] ?? "../metronforge-site-dev/illustrated-playwright",
);
const requireBook = createRequire(join(book, "package.json"));
const { parse } = requireBook("yaml");
const root = "docs/evidence/colour/catalogue/book-input";
const read = (path) => readFileSync(join(book, path), "utf8");
const hash = (text) => createHash("sha256").update(text).digest("hex");
const sources = {};
const source = (path) => {
  const text = read(path);
  sources[path] = hash(text);
  return text;
};
const themeCss = source("src/styles/theme.css");
const spreadCss = source("src/styles/spread.css");
const mapCss = source("src/styles/map.css");

function declarations(block) {
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(([, key, value]) => [
      key,
      value.trim(),
    ]),
  );
}

function rootProperties(css, mode) {
  const properties = {};
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (
      selectors.split(",").some((s) => {
        const selector = s.replace(/\/\*[\s\S]*?\*\//g, "").trim();
        return (
          selector === ":root" || selector === `:root[data-theme="${mode}"]`
        );
      })
    )
      Object.assign(properties, declarations(body));
  }
  return properties;
}

function hex(value, properties, seen = []) {
  if (/^#[\da-f]{6}$/i.test(value)) return value.toLowerCase();
  const variable = /^var\(--([\w-]+)\)$/.exec(value)?.[1];
  if (
    !variable ||
    seen.includes(variable) ||
    !Object.hasOwn(properties, variable)
  )
    throw new Error(`Unresolved colour: ${value}`);
  return hex(properties[variable], properties, [...seen, variable]);
}

const mapProperties = declarations(
  /^\.map-ui\s*\{([^}]+)\}/.exec(mapCss)?.[1] ?? "",
);
if (!mapCss.includes("fill: color-mix(in srgb, var(--c) 6%, var(--bg))"))
  throw new Error("Revisit book lane fill: the CSS mix changed");
const themes = {};
const frameColors = {};
const statusColors = {};
for (const mode of ["light", "dark"]) {
  const properties = {
    ...rootProperties(themeCss, mode),
    ...rootProperties(spreadCss, mode),
    ...mapProperties,
  };
  const color = (key) => hex(properties[key], properties);
  frameColors[mode] = color("cmap-frame");
  statusColors[mode] = {
    success: color("cmap-success"),
    fail: color("cmap-fail"),
  };
  themes[mode] = {
    base: {
      bg: color("bg"),
      node: color("node"),
      fg: color("fg"),
      mutedFg: color("muted-fg"),
      border: color("border"),
    },
    accent: color("accent"),
    layers: Object.fromEntries(
      Object.keys(mapProperties)
        .filter((key) => key.startsWith("cmap-layer-"))
        .map((key) => [key.slice(11), color(key)]),
    ),
  };
}

const outputs = new Map();
const paths = [...globSync("src/content/maps/*.yaml", { cwd: book })].sort();
if (!paths.length) throw new Error("No book maps found");
for (const path of paths) {
  const map = parse(source(path));
  const declared = Object.keys(map.layers).sort();
  const used = [
    ...new Set(
      ["nodes", "lanes", "concepts"].flatMap((key) =>
        Object.values(map[key] ?? {})
          .map((entry) => entry.layer)
          .filter(Boolean),
      ),
    ),
  ].sort();
  for (const id of new Set([...declared, ...used])) {
    if (
      !declared.includes(id) ||
      !Object.hasOwn(themes.light.layers, id) ||
      !Object.hasOwn(themes.dark.layers, id)
    )
      throw new Error(`Unmapped layer ${id}: ${path}`);
  }
  const name = `${map.id.replaceAll(".", "-")}.json`;
  if (outputs.has(name)) throw new Error(`Duplicate map id: ${map.id}`);
  outputs.set(name, {
    source: path,
    sha256: sources[path],
    declared,
    used,
    lanes: Object.fromEntries(
      Object.entries(map.lanes ?? {}).map(([id, lane]) => [
        id,
        { layer: lane.layer },
      ]),
    ),
  });
}
// Keep the guarded paint blocks, not the full stylesheet, for offline measurement.
const paintSelectors = new Set([
  ".map-ui .node.ghost rect",
  ".map-ui .node text",
  ".map-ui .node text.tag",
  ".map-ui .edge path",
  ".map-ui .lane.ghost text",
  ".map-ui .lane.ghost rect",
  ".map-ui .lane text",
  ".map-ui .lane rect",
  ".map-ui .node.ghost text",
  ".map-ui .node.ghost text.tag",
  ".map-ui .edge.ghost",
]);
ghostPaint(mapCss, "");
const paintCss = [...mapCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, selector]) => paintSelectors.has(selector.trim()))
  .map(([, selector, body]) => `${selector.trim()} {${body}}`)
  .join("\n");
outputs.set("ghost-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: paintCss,
});
outputs.set("current-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: currentPaint(mapCss, ""),
});
outputs.set("failure-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: failurePaint(mapCss, ""),
});
outputs.set("token-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: tokenPaint(mapCss, ""),
});
outputs.set("themes.json", themes);
outputs.set("frame-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: framePaint(mapCss, ""),
  colors: frameColors,
});
outputs.set("special-paint.json", {
  source: "src/styles/map.css",
  sha256: sources["src/styles/map.css"],
  css: specialPaint(mapCss, ""),
  colors: statusColors,
});
outputs.set("provenance.json", {
  repository: "metronforge-site-dev",
  directory: "illustrated-playwright",
  revision: execFileSync("git", ["-C", book, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim(),
  yamlVersion: requireBook("yaml/package.json").version,
  // Hashes identify the actual working files even if the checkout is dirty.
  sources,
});
// A removed source map must not silently survive in the frozen inventory.
for (const path of globSync(`${root}/*.json`)) {
  if (!outputs.has(path.slice(root.length + 1)))
    throw new Error(`Unexpected book input; review and remove it: ${path}`);
}
for (const [name, value] of outputs) {
  const path = `${root}/${name}`;
  const text = await format(JSON.stringify(value), { parser: "json" });
  if (text.split("\n").length > 500)
    throw new Error(`Evidence exceeds 500 lines: ${path}`);
  if (process.argv.includes("--check")) {
    if (readFileSync(path, "utf8") !== text)
      throw new Error(`Stale book export: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${paths.length} book source maps; 2 themes; ${Object.keys(sources).length} source hashes.`,
);
