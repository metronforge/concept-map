# Order certificates: dagre, 2-1, natural

Terminal: crossing regression. Mapping: disagrees.

Within-rank matches: 8 → 8; rank matches: 68 → 68.

Dropped order relations: 2. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To        | Checked positive cycle                                                                                                                                                                                                                                      |
| ---------------------------- | --------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.21248.nodes[2]` | `scroll`  | `inert`   | `sketch.rank.21248.nodes[2]` → `edges.inert_scroll`                                                                                                                                                                                                         |
| `sketch.rank.17536.nodes[2]` | `stable`  | `enabled` | `sketch.rank.17536.nodes[2]` → `edges.stable_visible` → `edges.visible_enabled`                                                                                                                                                                             |
| `sketch.rank.17536.nodes[1]` | `stable`  | `visible` | `sketch.rank.17536.nodes[1]` → `edges.stable_visible`                                                                                                                                                                                                       |
| `sketch.rank.11392.nodes[1]` | `resolve` | `strict`  | `edges.resolve_strict` → `sketch.rank.11392.nodes[1]`                                                                                                                                                                                                       |
| `sketch.rank.21248.nodes[1]` | `scroll`  | `hit`     | `sketch.rank.21248.nodes[1]` → `edges.scroll_hit`                                                                                                                                                                                                           |
| `sketch.strict:stable`       | `strict`  | `stable`  | `edges.visible_enabled` → `edges.enabled_inert` → `edges.inert_scroll` → `edges.scroll_hit` → `edges.hit_click` → `sketch.click:retry` → `lane.end.retry` → `lane.start.resolve` → `edges.resolve_strict` → `sketch.strict:stable` → `edges.stable_visible` |
| `sketch.click:retry`         | `click`   | `retry`   | `edges.visible_enabled` → `edges.enabled_inert` → `edges.inert_scroll` → `edges.scroll_hit` → `edges.hit_click` → `sketch.click:retry` → `lane.end.retry` → `lane.start.resolve` → `edges.resolve_strict` → `sketch.strict:stable` → `edges.stable_visible` |
