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
    // Measured 34709 B + 1024 B margin (stated relation hints).
    limit: "35733 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Measured 18378 B + 551 B margin (finite geometry checks).
    limit: "18929 B",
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
    // Measured 27108 B + 813 B margin (strict SVG path parser).
    limit: "27921 B",
  },
  {
    name: "same-rank alignment (standalone on-demand entry; includes shared Zod)",
    path: "dist/layout/place-same-rank.js",
    gzip: true,
    // Measured 32289 B + 968 B margin (strict SVG path parser).
    limit: "33257 B",
  },
  {
    name: "stated relations (standalone on-demand entry)",
    path: "dist/layout/place-relations.js",
    gzip: true,
    // Measured 35414 B + 1024 B margin (route checks count overlapping boxes).
    limit: "36438 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Measured 32951 B + 988 B margin (strict SVG path parser).
    limit: "33939 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Measured 35030 B + 1000 B margin (strict SVG path parser).
    limit: "36030 B",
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
    // Measured 7208 B + 216 B margin (strict SVG path parser).
    limit: "7424 B",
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
