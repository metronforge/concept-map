# Order certificates: elk, 2-1, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 7 → 8; rank matches: 70 → 70.

Dropped order relations: 0. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To        | Checked positive cycle                                                          |
| ---------------------------- | --------- | --------- | ------------------------------------------------------------------------------- |
| `sketch.rank.21248.nodes[2]` | `scroll`  | `inert`   | `sketch.rank.21248.nodes[2]` → `edges.inert_scroll`                             |
| `sketch.rank.17536.nodes[2]` | `stable`  | `enabled` | `sketch.rank.17536.nodes[2]` → `edges.stable_visible` → `edges.visible_enabled` |
| `sketch.rank.17536.nodes[1]` | `stable`  | `visible` | `sketch.rank.17536.nodes[1]` → `edges.stable_visible`                           |
| `sketch.rank.11392.nodes[1]` | `resolve` | `strict`  | `edges.resolve_strict` → `sketch.rank.11392.nodes[1]`                           |
| `sketch.rank.21248.nodes[1]` | `scroll`  | `hit`     | `sketch.rank.21248.nodes[1]` → `edges.scroll_hit`                               |
