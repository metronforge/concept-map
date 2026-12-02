# Frozen book inputs

- `themes.json`: resolved opaque base, accent and layer colours for both themes.
- `<map>.json`: source path and SHA-256, declared and used layer ids, lane ids
  and their layer ids. Geometry and prose are not needed for these checks.
- `provenance.json`: source revision, parser version and all source hashes.

See [the book report README](../book/README.md) for export and check commands,
the CSS resolution scope and remaining measurements. The catalogue reads these
files directly; the site checkout is needed only to reproduce their export.
