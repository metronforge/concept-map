// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Margin = min(1000 B, 3% of measured gzip), rounded down.
const cases = [
  {
    name: "trace recorder (without DOM or Zod)",
    path: "dist/trace/index.js",
    gzip: true,
    // Record scenarios from a run. Measured 1918 B + 57 B margin.
    limit: "1975 B",
  },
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
    // Keep authored numbers on arrows and labels clear of boxes. Measured 49169 B + 100 B.
    limit: "49269 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Keep authored numbers on arrows and labels clear of boxes. Measured 26227 B + 100 B.
    limit: "26327 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Show variable values while a scenario plays. Measured 6339 B + 100 B.
    limit: "6439 B",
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
    // Share number placement between layout and refinement. Measured 31588 B + 100 B.
    limit: "31688 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Reserve arrow numbers at the drawn size. Measured 50869 B + 100 B.
    limit: "50969 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Reserve arrow numbers at the drawn size. Measured 39166 B + 100 B.
    limit: "39266 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Reserve arrow numbers at the drawn size. Measured 41592 B + 100 B.
    limit: "41692 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Check channel paths and spaced tracks against circles. Measured 4734 B + 100 B.
    limit: "4834 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ check }",
    },
    gzip: true,
    // Report background arrows per step. Measured 10930 B + 100 B.
    limit: "11030 B",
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
    name: "lane and frame heading contacts (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkHeadings }",
    },
    gzip: true,
    // Measured 5199 B + 155 B margin.
    limit: "5354 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Show variable values while a scenario plays. Measured 20268 B + 100 B.
    limit: "20368 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
