# Order certificates: dagre, 4-4, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 5 → 6; rank matches: 42 → 49.

Dropped order relations: 0. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From    | To       | Checked positive cycle                                                             |
| ---------------------------- | ------- | -------- | ---------------------------------------------------------------------------------- |
| `sketch.rank.23808.nodes[1]` | `first` | `failed` | `sketch.rank.23808.nodes[1]` → `edges.failed_later` → `sketch.rank.23808.nodes[2]` |
| `sketch.rank.23808.nodes[2]` | `first` | `later`  | `sketch.rank.23808.nodes[1]` → `edges.failed_later` → `sketch.rank.23808.nodes[2]` |
