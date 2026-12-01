# Order certificates: elk, 2-3, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 3 → 3; rank matches: 74 → 75.

Dropped order relations: 0. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To        | Checked positive cycle                         |
| ---------------------------- | --------- | --------- | ---------------------------------------------- |
| `sketch.rank.38656.nodes[1]` | `visible` | `enabled` | `edges.then` → `sketch.rank.38656.nodes[1]`    |
| `sketch.rank.27392.nodes[1]` | `compare` | `changed` | `edges.changed` → `sketch.rank.27392.nodes[1]` |
| `sketch.rank.21760.nodes[1]` | `box`     | `stored`  | `sketch.rank.21760.nodes[1]` → `edges.first`   |
