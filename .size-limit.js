// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Second audit: margin = min(1000 B, 3% of measured gzip), rounded down.
const cases = [
  {
    name: "web component (pre-resolved map; with Zod)",
    path: "dist/element.js",
    entry: ["element"],
    gzip: true,
    // Measured 32108 B + 963 B margin.
    limit: "33071 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Measured 16889 B + 506 B margin.
    limit: "17395 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Measured 4385 B + 131 B margin.
    limit: "4516 B",
  },
  {
    name: "source and resolved validation (with Zod)",
    path: "dist/index.js",
    import: {
      "dist/index.js": "{ SourceMapSchema, ResolvedMapSchema }",
    },
    gzip: true,
    // Measured 11053 B + 331 B margin.
    limit: "11384 B",
  },
  {
    name: "layout port (with Zod; engine supplied by host)",
    entry: ["index"],
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ layout, measureLabel }",
    },
    gzip: true,
    // Static entry: measured 24140 B + 724 B margin (3% rounded down).
    limit: "24864 B",
  },
  {
    name: "same-rank alignment (standalone on-demand entry; includes shared Zod)",
    path: "dist/layout/place-same-rank.js",
    gzip: true,
    // Complete lazy stage: 29044 B + 871 B (3%) margin; includes channel routing.
    // Author approved the 4 KB rise for this on-demand alignment entry.
    limit: "29915 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Measured 29898 B + 896 B margin (3% rounded down).
    limit: "30794 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Initial measured 32233 B + 966 B margin (3% rounded down).
    limit: "33199 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Measured 4394 B + 131 B margin.
    limit: "4525 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/stages/report.js",
    import: {
      "dist/layout/stages/report.js": "{ check }",
    },
    gzip: true,
    // Measured 5719 B + 171 B margin (3% rounded down).
    limit: "5890 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Measured 16908 B + 507 B margin.
    limit: "17415 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
