# Persistent failure nodes

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-failure-catalogue.mjs
node scripts/colour-failure-catalogue.mjs --check
```

To check the frozen book source export, read only:

```sh
node scripts/export-book-colours.mjs ../metronforge-site-dev/illustrated-playwright --check
```

- `defaults/`, `examples/`, `book/`: one report per opaque context, matching
  the paths in the parent inventory. Each records input hashes, painted RGB,
  background RGB, WCAG contrast, threshold and signed informational APCA Lc.
- `summary.md`: 82 reports with 656 role/background rows, including 328
  ghost floor checks and 328 ghost < normal checks.
- `../book-input/failure-paint.json`: guarded persistent failure CSS blocks
  and original stylesheet hash. Status colours and ghost opacities come from
  the existing hashed special and ghost exports.

A persistent `.fail` node uses the failure colour for its first text element
and border, with the normal node fill. A `.fail.ghost` node restores foreground
text and border colours, uses background fill, and retains basic ghost text
and tag opacities. Text and tag use 4.5:1 normally and a 2:1 ghost floor;
strokes use 3:1 normally and a 1.3:1 ghost floor. Each ghost mark must have
less contrast than its corresponding normal mark. Compositing uses encoded
sRGB channels before WCAG and APCA conversion, without hex quantization.
Tags are the secondary text element; the first label uses the failure override.

Normal contrast passes in 328 out of 328 cases. Ghost tags fail their floor in
82 out of 82 contexts. Ghost inside and outside strokes fail in 46 out of 164
cases, all 23 book dark contexts at 1.288017721:1. All 328 ghost order checks
pass. These are repeated style contexts, not visible failure-object counts;
a map without a failure node still contributes its available style context.

This inventory isolates persistent failure nodes, including their basic ghost
state. It excludes current, highlight, visited, callout, failnow and oknow
combinations. Those can override strokes or fills again. It does not assert
normal <= current for these nodes. Lane surrounds, tokens and other surface
mixes remain outside this report. Existing evidence and thresholds are unchanged.
