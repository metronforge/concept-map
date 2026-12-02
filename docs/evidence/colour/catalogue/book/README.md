# Book source colours

These reports measure the opaque roles and lane text of all 23 source maps in
`metronforge-site-dev/illustrated-playwright`, in both themes. The book loads
`theme.css`, `spread.css` and `map.css` in that order through its Astro config.
It supplies its own map CSS. Its orange accent and dark backgrounds therefore
come from that CSS, not from the library's blue accent or proposed defaults.

Reproduce the reports from the frozen inputs, from this repository root:

```sh
npm run build
node scripts/colour-catalogue.mjs --check
```

To compare the inputs with the original site checkout, with its dependencies
already installed (the exporter uses that checkout's `yaml` package):

```sh
node scripts/export-book-colours.mjs /path/to/metronforge-site-dev/illustrated-playwright --check
```

Omit `--check` to export inputs or generate reports. Both scripts write only
inside this repository's evidence folder; the site checkout is read only.
The source revision, YAML parser version and SHA-256 hashes of the three
stylesheets and every source map are recorded in `../book-input/provenance.json`.
Hashes identify the actual working files, including any uncommitted changes.

- `<map>/{light,dark}.md`: one row per role or pair, with all four vision
  distances, worst model and the checker's findings. Lane text uses the
  book's 6% layer / 94% background lane fill and the 4.5:1 text threshold.
- `layer-counts.md`: declared layers, used layers and used ids from source
  YAML. Used means referenced by nodes, lanes or concept groups.
- `summary.md`: report index, row counts and checker hard-defect counts.

The export resolves literal root custom properties and variable aliases in
the first `.map-ui` block. Unmapped layer ids, unresolved colours and a changed
lane-fill formula stop the export. This is a source inventory, not a browser
cascade measurement or proof about the deployed site. Other selectors and
component overrides are outside its scope. Basic ghost opacity and current node, edge and badge paints are measured
separately in [../ghost/](../ghost/README.md) and
[../current/](../current/README.md). Normal and ghost frame paints are measured in [../frame/](../frame/README.md).
APCA for opaque and basic painted roles is recorded in the separate APCA
inventories. Status code text and isolated special-node fills are measured in
[../special/](../special/README.md). Persistent failure overrides and their basic ghost state are measured in
[../failure/](../failure/README.md). Isolated token and glow paints are measured in
[../token/](../token/README.md). Combined states and other surface mixes remain for a later catalogue increment.

`app` and `test` are separate declared layer ids that both resolve to the
same `--pw-test` colour. They deliberately remain separate in reports: merging
them would hide the indistinguishability finding on maps that use both.
