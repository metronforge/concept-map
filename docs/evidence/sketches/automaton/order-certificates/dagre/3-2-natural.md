# Order certificates: dagre, 3-2, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 2 → 5; rank matches: 42 → 43.

Dropped order relations: 7. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From       | To         | Checked positive cycle                                                                                                        |
| ---------------------------- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.12544.nodes[1]` | `headers`  | `response` | `edges.hr` → `sketch.rank.12544.nodes[1]`                                                                                     |
| `sketch.abort:fallback`      | `abort`    | `fallback` | `sketch.fallback:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:fallback`                                   |
| `sketch.fallback:export`     | `fallback` | `export`   | `sketch.fallback:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:fallback`                                   |
| `sketch.rank.24832.nodes[1]` | `fallback` | `defaults` | `sketch.defaults:export` → `separate.export:fallback` → `sketch.rank.24832.nodes[1]`                                          |
| `sketch.defaults:export`     | `defaults` | `export`   | `sketch.defaults:export` → `separate.export:fallback` → `sketch.rank.24832.nodes[1]`                                          |
| `sketch.rank.20352.nodes[1]` | `abort`    | `record`   | `lane.end.fallback` → `lane.start.record` → `sketch.rank.20352.nodes[1]` → `sketch.abort:export` → `separate.export:fallback` |
| `sketch.abort:export`        | `abort`    | `export`   | `lane.end.fallback` → `lane.start.record` → `sketch.rank.20352.nodes[1]` → `sketch.abort:export` → `separate.export:fallback` |
| `sketch.abort:defaults`      | `abort`    | `defaults` | `separate.export:abort` → `sketch.abort:defaults` → `lane.end.defaults` → `lane.start.record` → `sketch.record:export`        |
| `sketch.record:export`       | `record`   | `export`   | `separate.export:abort` → `sketch.abort:defaults` → `lane.end.defaults` → `lane.start.record` → `sketch.record:export`        |
| `sketch.record:defaults`     | `record`   | `defaults` | `sketch.record:defaults` → `separate.defaults:abort` → `lane.end.abort` → `lane.start.record`                                 |
