// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Public API review: reserve 100 bytes above each measured gzip size.
const cases = [
  {
    name: "experimental DSL (with Zod)",
    path: "dist/dsl/index.js",
    gzip: true,
    // Blank lines, broken conditions and expression texts in one form.
    // Measured 35197 B + 100 B.
    limit: "35297 B",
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
    // Box-obstruction detection. Measured 54236 B + 100 B.
    limit: "54336 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Write valid SVG text. Measured 28392 B + 100 B.
    limit: "28492 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Write valid SVG text. Measured 8569 B + 100 B.
    limit: "8669 B",
  },
  {
    name: "source and resolved validation (with Zod)",
    path: "dist/index.js",
    import: {
      "dist/index.js": "{ SourceMapSchema, ResolvedMapSchema }",
    },
    gzip: true,
    // Right-angled routing. Measured 13635 B + 100 B.
    limit: "13735 B",
  },
  {
    name: "layout port (with Zod; engine supplied by host)",
    entry: ["index"],
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ layout, fontTableMeasurer }",
    },
    gzip: true,
    // Optional route searches count apart; resizing repairs its last draw.
    // Measured 34359 B + 100 B.
    limit: "34459 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Keep a checked drawing when preferred routing fails. Measured 54802 B + 100 B.
    limit: "54902 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Preferred stated hint selection and reporting. Measured 42135 B + 100 B.
    limit: "42235 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Preferred stated hint selection and reporting. Measured 44536 B + 100 B.
    limit: "44636 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Bound channel routing. Measured 5365 B + 100 B.
    limit: "5465 B",
  },
  {
    name: "box obstruction repair (standalone on-demand entry)",
    path: "dist/layout/route/repair-obstructions.js",
    gzip: true,
    // Reroute an arrow around an unrelated box. Measured 22492 B + 100 B.
    limit: "22592 B",
  },
  {
    name: "right-angled routing (standalone on-demand entry)",
    path: "dist/layout/route/right-angled.js",
    gzip: true,
    // Refuse a proposal before its labels are placed. Measured 31331 B + 100 B.
    limit: "31431 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ check }",
    },
    gzip: true,
    // Right-angled routing. Measured 11925 B + 100 B.
    limit: "12025 B",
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
    // Arrow kinds. Measured 21804 B + 100 B.
    limit: "21904 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
