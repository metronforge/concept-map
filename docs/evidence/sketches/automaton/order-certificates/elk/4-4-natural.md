# Order certificates: elk, 4-4, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 4 → 3; rank matches: 37 → 49.

Dropped order relations: 3. Lost previously matching pairs: 1; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.failed:later`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From     | To       | Checked positive cycle                                                                                                                |
| ---------------------------- | -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.first:failed`        | `first`  | `failed` | `sketch.failed:later` → `lane.end.later` → `lane.start.retry` → `separate.retry:stop` → `separate.stop:first` → `sketch.first:failed` |
| `sketch.failed:later`        | `failed` | `later`  | `sketch.failed:later` → `lane.end.later` → `lane.start.retry` → `separate.retry:stop` → `separate.stop:first` → `sketch.first:failed` |
| `sketch.rank.23808.nodes[1]` | `first`  | `failed` | `sketch.rank.23808.nodes[1]` → `edges.failed_later` → `sketch.rank.23808.nodes[2]`                                                    |
| `sketch.rank.23808.nodes[2]` | `first`  | `later`  | `sketch.rank.23808.nodes[1]` → `edges.failed_later` → `sketch.rank.23808.nodes[2]`                                                    |
| `sketch.first:later`         | `first`  | `later`  | `lane.start.retry` → `separate.retry:stop` → `separate.stop:first` → `sketch.first:later` → `lane.end.later`                          |
