// Size Limit externalizes peer dependencies by default. Measure actual consumer bytes.
// Public API review: reserve 100 bytes above each measured gzip size.
const cases = [
  {
    name: "outside clock timeline (without DOM or Zod)",
    path: "dist/timeline/index.js",
    gzip: true,
    // Wait on the node outline (+193 B). Measured 5630 B + 100 B.
    limit: "5730 B",
  },
  {
    // Read failed checks (+387 B). Measured 12465 B + 100 B.
    name: "Playwright reporter and request fixture (with Zod)",
    path: "dist/playwright/index.js",
    gzip: true,
    limit: "12565 B",
  },
  {
    // Show failed checks (+203 B). Measured 22545 B + 100 B.
    name: "Playwright draft command (with Zod)",
    path: "dist/dsl/cli/draft/command.js",
    gzip: true,
    limit: "22645 B",
  },
  {
    // Match both state names and show failed checks (+254 B). Measured 39241 B + 100 B.
    name: "Playwright replay command (with Zod)",
    path: "dist/dsl/cli/replay/command.js",
    gzip: true,
    limit: "39341 B",
  },
  {
    name: "experimental DSL (with Zod)",
    path: "dist/dsl/index.js",
    gzip: true,
    // Named facts for refused steps. Measured 36008 B + 100 B.
    limit: "36108 B",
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
    // Labels beside headings. Measured 56866 B + 100 B.
    limit: "56966 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Labels beside headings. Measured 30563 B + 100 B.
    limit: "30663 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Outside clock support. Measured 8830 B + 100 B.
    limit: "8930 B",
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
    // Labels beside headings. Measured 37134 B + 100 B.
    limit: "37234 B",
  },
  {
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // Labels beside headings. Measured 56374 B + 100 B.
    limit: "56474 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Labels beside headings. Measured 42546 B + 100 B.
    limit: "42646 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Labels beside headings. Measured 44879 B + 100 B.
    limit: "44979 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Loop head spacing. Measured 5386 B + 100 B.
    limit: "5486 B",
  },
  {
    name: "box obstruction repair (standalone on-demand entry)",
    path: "dist/layout/route/repair-obstructions.js",
    gzip: true,
    // Labels beside headings. Measured 22824 B + 100 B.
    limit: "22924 B",
  },
  {
    name: "right-angled routing (standalone on-demand entry)",
    path: "dist/layout/route/right-angled.js",
    gzip: true,
    // Labels beside headings. Measured 31644 B + 100 B.
    limit: "31744 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ check }",
    },
    gzip: true,
    // Loop head spacing. Measured 11937 B + 100 B.
    limit: "12037 B",
  },
  {
    name: "node text containment (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkNodeText }",
    },
    gzip: true,
    // Loop head spacing. Measured 3366 B + 100 B.
    limit: "3466 B",
  },
  {
    name: "lane and frame heading contacts (standalone; without DOM or Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ checkHeadings }",
    },
    gzip: true,
    // Loop head spacing. Measured 5575 B + 100 B.
    limit: "5675 B",
  },
  {
    name: "complete root API (with Zod)",
    path: "dist/index.js",
    gzip: true,
    // Outside clock support. Measured 22183 B + 100 B.
    limit: "22283 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({
    ...config,
    ...(check.name.startsWith("Playwright") && { platform: "node" }),
    external: [],
  }),
}));
