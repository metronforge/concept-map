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
    // Check reroutes against attached numbers and markers. Measured 46746 B + 100 B.
    limit: "46846 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Show one step number per pass in the whole map. Measured 24481 B + 100 B.
    limit: "24581 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Render line jumps on the server. Measured 5694 B + 100 B.
    limit: "5794 B",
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
    // Validate scenario variables and the values hops set. Measured 31315 B + 100 B.
    limit: "31415 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Place nested fractions within half a grid step. Measured 50627 B + 100 B.
    limit: "50727 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Route sketch arrows around numbers and callouts. Measured 38942 B + 100 B;
    // the rise of more than 1 KB was approved by the author in its pull request.
    limit: "39042 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Find open tracks between attached numbers and callouts. Measured 41379 B + 100 B;
    // the rise of more than 1 KB was approved by the author in its pull request.
    limit: "41479 B",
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
    // Free a backward arrow only when it closes a cycle. Measured 10809 B + 100 B.
    limit: "10909 B",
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
    // Validate scenario variables and the values hops set. Measured 19679 B + 100 B.
    limit: "19779 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
