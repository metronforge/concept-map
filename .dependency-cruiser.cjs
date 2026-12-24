module.exports = {
  forbidden: [
    {
      name: "trace-only-trace-at-runtime",
      severity: "error",
      from: { path: "^src/trace/" },
      to: {
        path: "^src/",
        pathNot: "^src/trace/",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "trace-is-independent",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/trace/" },
      to: { path: "^src/trace/" },
    },
    {
      name: "color-only-color",
      severity: "error",
      from: { path: "^src/color/" },
      to: { path: "^src/", pathNot: "^src/color/" },
    },
    {
      name: "color-is-independent",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/color/" },
      to: { path: "^src/color/" },
    },
    {
      name: "dom-no-element",
      severity: "error",
      from: { path: "^src/dom/" },
      to: { path: "^src/element([.]ts$|/)" },
    },
    {
      name: "layout-only-schema",
      severity: "error",
      from: { path: "^src/layout/" },
      to: { path: "^src/", pathNot: "^src/(layout/|schema([.]ts$|/))" },
    },
    {
      name: "engines-only-adapters",
      severity: "error",
      from: { path: "^src/", pathNot: "^src/layout/(dagre|elk)[.]ts$" },
      to: { path: "node_modules/(@dagrejs/dagre|elkjs)" },
    },
    {
      name: "element-layout-imports-are-dynamic",
      severity: "error",
      from: { path: "^src/element/layout[.]ts$" },
      to: {
        path: "^src/layout/",
        dependencyTypesNot: ["type-only", "dynamic-import"],
      },
    },
    {
      name: "element-layout-only-public-entries",
      severity: "error",
      from: { path: "^src/element/layout[.]ts$" },
      to: {
        path: "^src/layout/",
        pathNot: "^src/layout/(index|dagre|elk)[.]ts$",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "player-only-pure-refinement",
      severity: "error",
      from: {
        path: "^src/",
        pathNot: "^src/(layout/|element/layout[.]ts$|dom/refine[.]ts$)",
      },
      to: { path: "^src/layout/", dependencyTypesNot: ["type-only"] },
    },
    {
      name: "refinement-only-pure-stage",
      severity: "error",
      from: { path: "^src/dom/refine[.]ts$" },
      to: {
        path: "^src/layout/",
        pathNot:
          "^src/layout/stages/(refine|report|label-check|hard-check|presentation)[.]ts$",
        dependencyTypesNot: ["type-only"],
      },
    },

    {
      name: "no-external-runtime-outside-schema",
      severity: "error",
      from: {
        path: "^src/",
        pathNot: "^src/schema([.]ts$|/)|^src/layout/(dagre|elk)[.]ts$",
      },
      to: {
        dependencyTypes: [
          "core",
          "npm",
          "npm-dev",
          "npm-optional",
          "npm-peer",
          "npm-bundled",
          "npm-no-pkg",
        ],
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "schema-no-other-module-imports",
      severity: "error",
      from: { path: "^src/schema([.]ts$|/)" },
      to: { path: "^src/", pathNot: "^src/schema([.]ts$|/)" },
    },
    {
      name: "math-is-the-core",
      comment:
        "One placement component: the exact mathematics imports only itself.",
      severity: "error",
      from: { path: "^src/layout/math/" },
      to: { path: "^src/", pathNot: "^src/layout/math/" },
    },
    { name: "no-cycles", severity: "error", from: {}, to: { circular: true } },
    {
      name: "schema-only-zod",
      severity: "error",
      from: { path: "^src/schema([.]ts$|/)" },
      to: {
        pathNot: "node_modules/zod|^src/schema([.]ts$|/)",
        dependencyTypesNot: ["type-only"],
      },
    },
    {
      name: "model-no-shell-or-render",
      severity: "error",
      from: { path: "^src/model/" },
      to: { path: "^src/(dom|render)/" },
    },
    {
      name: "core-no-shell",
      severity: "error",
      from: { path: "^src/(index[.]ts$|schema|model|render)" },
      to: { path: "^src/(dom/|element)" },
    },
    {
      name: "model-schema-types-only",
      severity: "error",
      // The SVG path grammar is part of the format and has no dependencies;
      // playback and the geometry checker share it.
      from: { path: "^src/model/" },
      to: {
        path: "^src/schema([.]ts$|/)",
        pathNot: "^src/schema/path-syntax[.]ts$",
        dependencyTypesNot: ["type-only"],
      },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
  },
};
