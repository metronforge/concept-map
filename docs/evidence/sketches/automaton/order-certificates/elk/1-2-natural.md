# Order certificates: elk, 1-2, natural

Terminal: joint selected. Mapping: agrees.

Within-rank matches: 7 → 7; rank matches: 81 → 98.

Dropped order relations: 0. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From    | To         | Checked positive cycle                        |
| ---------------------------- | ------- | ---------- | --------------------------------------------- |
| `sketch.rank.36416.nodes[1]` | `call`  | `error`    | `sketch.rank.36416.nodes[1]` → `edges.closed` |
| `sketch.rank.31680.nodes[1]` | `owned` | `shortcut` | `sketch.rank.31680.nodes[1]` → `edges.owns`   |
