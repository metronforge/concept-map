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
    // Shared-segment check (#432): measured 41849 B + 400 B margin.
    // Validating untrusted JSON in the element (#160), approved by the author
    // on 20 Dec 2026: measured 45372 B + 100 B margin.
    // Line jumps (#435), up to 1 KB allowed by the author: measured 46355 B + 100 B.
    // Share the panel choice with routing. Measured 46520 B + 100 B.
    limit: "46620 B",
  },
  {
    name: "browser player (pre-resolved map)",
    path: "dist/dom/index.js",
    import: {
      "dist/dom/index.js": "{ MapPlayer, connectConcepts }",
    },
    gzip: true,
    // Author approved component/player growth for real-font refinement (#193).
    // With the shared-segment check (#432) and cancelling obsolete widths
    // (#162): measured 23109 B, limit unchanged from #432.
    // Checking host narrow drawings without Zod (#160): measured 23528 B + 100 B.
    // Line jumps (#435), up to 1 KB allowed by the author: measured 24358 B + 100 B.
    limit: "24458 B",
  },
  {
    name: "server render (pre-resolved map)",
    path: "dist/index.js",
    import: {
      "dist/index.js":
        "{ renderSvg, renderPanelParts, renderConcepts, derive, initialState }",
    },
    gzip: true,
    // Measured 4729 B + 136 B margin (link URL policy); callout rows added 47 B.
    // Line jumps (#435), up to 1 KB allowed by the author: measured 5694 B + 100 B.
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
    // Measured 27980 B + 839 B margin (dropped free hints before staging).
    limit: "30700 B",
  },
  {
    // Same-rank groups and required pins go through this entry too; their
    // separate alignment entry was removed with the old same-rank stage.
    name: "placement state: pins, same-rank groups, stated relations (on-demand entry)",
    path: "dist/layout/place-stated-request.js",
    gzip: true,
    // The entry layout loads on demand, with the solver and its fallback.
    // The old path, place-relations.js, left the solver out (33794 B).
    // Measured 46354 B with checked cycle witnesses (+71 B from 46283 B).
    // Prevent small routing changes from adding up across decisions with
    // two references per layout decision and a total-depth bound.
    // Measured 47190 B + 100 B margin.
    // Check required relations and lanes during routing. Measured 47574 B + 100 B.
    // Check visible routes after moving arrow text to the panel. Measured 47954 B + 100 B.
    limit: "48054 B",
  },
  {
    name: "preferred sketch placement (standalone on-demand entry)",
    path: "dist/layout/place-sketch.js",
    gzip: true,
    // Measured 36163 B + 100 B margin; callout rows added 9 B.
    // Shared-segment check (#432): measured 36498 B + 100 B margin.
    // Deeper existing routing defects count again (#201): measured 36673 B + 100 B.
    // Start sketch comparisons with a safe repair. Measured 36841 B + 100 B.
    // Check panel labels against their own arrows. Measured 37147 B + 100 B.
    limit: "37247 B",
  },
  {
    name: "joint sketch selection (standalone on-demand entry)",
    path: "dist/layout/finish-sketch.js",
    gzip: true,
    // Measured 36249 B + 1000 B margin (viewport origin).
    // Give safe repairs priority over sketch scores. Measured 39308 B + 100 B.
    // Check panel labels against their own arrows. Measured 39607 B + 100 B.
    limit: "39707 B",
  },
  {
    name: "channel routing (standalone on-demand entry)",
    path: "dist/layout/route/channel-layout.js",
    gzip: true,
    // Measured 4436 B + 130 B margin.
    limit: "4566 B",
  },
  {
    name: "layout check (quality report with font tables, without Zod)",
    path: "dist/layout/index.js",
    import: {
      "dist/layout/index.js": "{ check }",
    },
    gzip: true,
    // Measured 9035 B + 65 B margin. The missing-default diagnostic raises the limit by 118 B.
    // Shared-segment check (#432): measured 10622 B + 100 B margin.
    limit: "10722 B",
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
    // Measured 17911 B + 537 B margin (stated relation hints).
    // Line jumps (#435), up to 1 KB allowed by the author: measured 19553 B + 100 B.
    limit: "19653 B",
  },
];
export default cases.map((check) => ({
  ...check,
  modifyRolldownConfig: (config) => ({ ...config, external: [] }),
}));
