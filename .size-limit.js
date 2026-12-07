// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Margin = min(1000 B, 3% of measured gzip), rounded down.
const cases = [
  {
    name: "colour palette and checks (without DOM or Zod)",
    path: "dist/color/index.js",
    gzip: true,
    // Measured 3416 B + 102 B margin.
    limit: "3518 B",
  },
  {
    name: "web component (pre-resolved map; with Zod)",
    path: "dist/element.js",
    entry: ["element"],
    gzip: true,
    // Measured 38795 B + 1000 B margin; default browser node-text bounds.
    // Author approved component/player growth for real-font refinement (#193).
    limit: "39795 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Measured 21035 B + 631 B margin; default browser node-text bounds.
    // Author approved component/player growth for real-font refinement (#193).
    limit: "21666 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Measured 4546 B + 136 B margin (link URL policy).
    limit: "4682 B",
  },
  {
    name: "source and resolved validation (with Zod)",
    path: "dist/index.js",
    import: {
      "dist/index.js": "{ SourceMapSchema, ResolvedMapSchema }",
    },
    gzip: true,
    // Measured 12080 B + 362 B margin (stated relation hints).
    limit: "12442 B",
  },
  {
    name: "layout port (with Zod; engine supplied by host)",
    entry: ["index"],
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ layout, measureLabel }",
    },
    gzip: true,
    // Measured 27980 B + 839 B margin (dropped free hints before staging).
    limit: "28819 B",
  },
  {
    name: "same-rank alignment (standalone on-demand entry; includes shared Zod)",
    path: "dist/layout/place-same-rank.js",
    gzip: true,
    // Measured 33494 B + 1000 B margin (viewport origin).
    limit: "34494 B",
  },
  {
    name: "stated relations (standalone on-demand entry)",
    path: "dist/layout/place-relations.js",
    gzip: true,
    // Measured 38762 B + 1000 B margin (placement keeps a checked grid point
    // when classification runs out of budget; fixedness proofs in the exact
    // affine state).
    limit: "39762 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Measured 34154 B + 1000 B margin (viewport origin).
    limit: "35154 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Measured 36249 B + 1000 B margin (viewport origin).
    limit: "37249 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Measured 4459 B + 133 B margin.
    limit: "4592 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/stages/report.js",
    import: {
      "dist/layout/stages/report.js": "{ check }",
    },
    gzip: true,
    // Measured 8721 B + 261 B margin (optional occupied text bounds).
    limit: "8982 B",
  },
  {
    name: "node text containment (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkNodeText }",
    },
    gzip: true,
    // Measured 2630 B + 78 B margin.
    limit: "2708 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Measured 17911 B + 537 B margin (stated relation hints).
    limit: "18448 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
