// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Public API review: reserve 100 bytes above each measured gzip size.
const cases = [
  {
    name: "trace recorder (without DOM or Zod)",
    path: "dist/trace/index.js",
    gzip: true,
    // Measured 1920 B + 100 B.
    limit: "2020 B",
  },
  {
    name: "colour palette and checks (without DOM or Zod)",
    path: "dist/color/index.js",
    gzip: true,
    // Node kinds and icons. Measured 3578 B + 100 B.
    limit: "3678 B",
  },
  {
    name: "web component (pre-resolved map; with Zod)",
    path: "dist/element.js",
    entry: ["element"],
    gzip: true,
    // Node kinds and icons. Measured 50579 B + 100 B.
    limit: "50679 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Node kinds and icons. Measured 26579 B + 100 B.
    limit: "26679 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Node kinds and icons. Measured 7141 B + 100 B.
    limit: "7241 B",
  },
  {
    name: "source and resolved validation (with Zod)",
    path: "dist/index.js",
    import: {
      "dist/index.js": "{ SourceMapSchema, ResolvedMapSchema }",
    },
    gzip: true,
    // Node kinds and icons. Measured 13429 B + 100 B.
    limit: "13529 B",
  },
  {
    name: "layout port (with Zod; engine supplied by host)",
    entry: ["index"],
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ layout, fontTableMeasurer }",
    },
    gzip: true,
    // Node kinds and icons. Measured 32477 B + 100 B.
    limit: "32577 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Node kinds and icons. Measured 51915 B + 100 B.
    limit: "52015 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Node kinds and icons. Measured 40150 B + 100 B.
    limit: "40250 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Node kinds and icons. Measured 42621 B + 100 B.
    limit: "42721 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Measured 4734 B + 100 B.
    limit: "4834 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ check }",
    },
    gzip: true,
    // Measured 10930 B + 100 B.
    limit: "11030 B",
  },
  {
    name: "node text containment (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkNodeText }",
    },
    gzip: true,
    // Node kinds and icons. Measured 2778 B + 100 B.
    limit: "2878 B",
  },
  {
    name: "lane and frame heading contacts (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkHeadings }",
    },
    gzip: true,
    // Measured 5222 B + 100 B.
    limit: "5322 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Node kinds and icons. Measured 20486 B + 100 B.
    limit: "20586 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
