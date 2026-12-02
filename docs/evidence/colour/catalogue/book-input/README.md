# Frozen book inputs

- `themes.json`: resolved opaque base, accent and layer colours for both themes.
- `<map>.json`: source path and SHA-256, declared and used layer ids, lane ids
  and their layer ids. Geometry and prose are not needed for these checks.
- `ghost-paint.json`: selected basic ghost paint blocks from the book stylesheet
  and its whole-source hash. Shared guards check the paint formulas; the ghost
  inventory reads their opacity values without the external checkout. Special
  highlighted, failure and callout overrides are outside this inventory.
- `failure-paint.json`: guarded persistent failure node text and border
  overrides, with normal and ghost node fills and the original stylesheet hash.
- `provenance.json`: source revision, parser version and all source hashes.

See [the book report README](../book/README.md) for export and check commands,
the CSS resolution scope and remaining measurements. The catalogue reads these
files directly; the site checkout is needed only to reproduce their export.
