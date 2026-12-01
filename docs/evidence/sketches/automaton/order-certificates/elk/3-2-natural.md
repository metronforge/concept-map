# Order certificates: elk, 3-2, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 5 → 5; rank matches: 42 → 42.

Dropped order relations: 8. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From       | To         | Checked positive cycle                                                                      |
| ---------------------------- | ---------- | ---------- | ------------------------------------------------------------------------------------------- |
| `sketch.abort:fallback`      | `abort`    | `fallback` | `sketch.fallback:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:fallback` |
| `sketch.fallback:export`     | `fallback` | `export`   | `sketch.fallback:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:fallback` |
| `sketch.abort:defaults`      | `abort`    | `defaults` | `sketch.defaults:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:defaults` |
| `sketch.defaults:export`     | `defaults` | `export`   | `sketch.defaults:export` → `lane.end.export` → `lane.start.abort` → `sketch.abort:defaults` |
| `sketch.rank.12544.nodes[1]` | `headers`  | `response` | `sketch.rank.12544.nodes[1]` → `edges.hr`                                                   |
| `sketch.record:fallback`     | `record`   | `fallback` | `sketch.record:fallback` → `lane.end.fallback` → `lane.start.record`                        |
| `sketch.record:defaults`     | `record`   | `defaults` | `sketch.record:defaults` → `lane.end.defaults` → `lane.start.record`                        |
| `sketch.abort:export`        | `abort`    | `export`   | `sketch.abort:export` → `lane.end.export` → `lane.start.abort`                              |
| `sketch.record:export`       | `record`   | `export`   | `sketch.record:export` → `lane.end.export` → `lane.start.record`                            |
