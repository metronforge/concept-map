// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Public API review: reserve 100 bytes above each measured gzip size.
const cases = [
  {
    name: "experimental DSL (with Chevrotain and Zod)",
    path: "dist/dsl/index.js",
    gzip: true,
    // Measured 57126 B + 100 B.
    limit: "57226 B",
  },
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
    // Follow the moving dot. Measured 52592 B + 100 B.
    limit: "52692 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Follow the moving dot. Measured 28132 B + 100 B.
    limit: "28232 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Node shapes. Measured 8084 B + 100 B.
    limit: "8184 B",
  },
  {
    name: "source and resolved validation (with Zod)",
    path: "dist/index.js",
    import: {
      "dist/index.js": "{ SourceMapSchema, ResolvedMapSchema }",
    },
    gzip: true,
    // Node shapes. Measured 13532 B + 100 B.
    limit: "13632 B",
  },
  {
    name: "layout port (with Zod; engine supplied by host)",
    entry: ["index"],
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ layout, fontTableMeasurer }",
    },
    gzip: true,
    // Scale node label positions. Measured 34131 B + 100 B.
    limit: "34231 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Node shapes. Measured 53014 B + 100 B.
    limit: "53114 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Node shapes. Measured 41208 B + 100 B.
    limit: "41308 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Node shapes. Measured 43610 B + 100 B.
    limit: "43710 B",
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
    // Node shapes. Measured 11788 B + 100 B.
    limit: "11888 B",
  },
  {
    name: "node text containment (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkNodeText }",
    },
    gzip: true,
    // Node shapes. Measured 3328 B + 100 B.
    limit: "3428 B",
  },
  {
    name: "lane and frame heading contacts (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkHeadings }",
    },
    gzip: true,
    // Node shapes. Measured 5591 B + 100 B.
    limit: "5691 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Node shapes. Measured 21375 B + 100 B.
    limit: "21475 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
