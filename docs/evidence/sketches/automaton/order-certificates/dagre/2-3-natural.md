# Order certificates: dagre, 2-3, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 1 → 2; rank matches: 74 → 74.

Dropped order relations: 3. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To        | Checked positive cycle                                                                                                                                                                          |
| ---------------------------- | --------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.38656.nodes[1]` | `visible` | `enabled` | `edges.then` → `sketch.rank.38656.nodes[1]`                                                                                                                                                     |
| `sketch.rank.27392.nodes[1]` | `compare` | `changed` | `edges.changed` → `sketch.rank.27392.nodes[1]`                                                                                                                                                  |
| `sketch.rank.21760.nodes[1]` | `box`     | `stored`  | `sketch.rank.21760.nodes[1]` → `edges.first`                                                                                                                                                    |
| `sketch.compare:changed`     | `compare` | `changed` | `lane.end.count` → `engine.compare` → `sketch.compare:changed` → `separate.changed:count`                                                                                                       |
| `sketch.stable:box`          | `stable`  | `box`     | `edges.then` → `edges.enabled_inert` → `lane.end.inert` → `lane.start.stable` → `sketch.stable:box` → `edges.first` → `edges.next` → `edges.changed` → `sketch.changed:count` → `edges.reached` |
| `sketch.changed:count`       | `changed` | `count`   | `edges.then` → `edges.enabled_inert` → `lane.end.inert` → `lane.start.stable` → `sketch.stable:box` → `edges.first` → `edges.next` → `edges.changed` → `sketch.changed:count` → `edges.reached` |
