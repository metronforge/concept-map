# Order certificates: elk, 4-3, natural

Terminal: no improvement. Mapping: disagrees.

Within-rank matches: 5 → 5; rank matches: 69 → 69.

Dropped order relations: 5. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From     | To            | Checked positive cycle                                                                                           |
| ---------------------------- | -------- | ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.40832.nodes[2]` | `tests`  | `last`        | `sketch.rank.40832.nodes[2]` → `edges.next` → `edges.last`                                                       |
| `sketch.rank.40832.nodes[1]` | `tests`  | `next`        | `edges.next` → `sketch.rank.40832.nodes[1]`                                                                      |
| `sketch.rank.9984.nodes[1]`  | `groups` | `parallel`    | `sketch.rank.9984.nodes[1]` → `edges.parallel`                                                                   |
| `sketch.last:replacement`    | `last`   | `replacement` | `lane.start.tests` → `edges.next` → `edges.last` → `sketch.last:replacement` → `lane.end.replacement`            |
| `sketch.next:replacement`    | `next`   | `replacement` | `lane.start.tests` → `edges.next` → `sketch.next:replacement` → `separate.replacement:last` → `lane.end.last`    |
| `sketch.tests:replacement`   | `tests`  | `replacement` | `lane.end.last` → `lane.start.tests` → `sketch.tests:replacement` → `separate.replacement:next` → `edges.last`   |
| `sketch.tests:next`          | `tests`  | `next`        | `engine.replacement` → `separate.replacement:tests` → `sketch.tests:next` → `sketch.next:last` → `lane.end.last` |
| `sketch.next:last`           | `next`   | `last`        | `engine.replacement` → `separate.replacement:tests` → `sketch.tests:next` → `sketch.next:last` → `lane.end.last` |
