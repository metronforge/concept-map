# Order certificates: dagre, 6-2, natural

Terminal: order regression. Mapping: agrees.

Within-rank matches: 6 → 6; rank matches: 60 → 52.

Dropped order relations: 9. Lost previously matching pairs: 8; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.mode:locator`, `sketch.mode:files`, `sketch.events:locator`, `sketch.events:files`, `sketch.check:locator`, `sketch.check:files`, `sketch.fill:locator`, `sketch.fill:files`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To        | Checked positive cycle                                                                                           |
| ---------------------------- | --------- | --------- | ---------------------------------------------------------------------------------------------------------------- |
| `sketch.mode:check`          | `mode`    | `check`   | `lane.end.locator` → `lane.start.mode` → `sketch.mode:check` → `sketch.check:locator`                            |
| `sketch.check:locator`       | `check`   | `locator` | `lane.end.locator` → `lane.start.mode` → `sketch.mode:check` → `sketch.check:locator`                            |
| `sketch.rank.11392.nodes[1]` | `locator` | `files`   | `sketch.rank.11392.nodes[1]` → `separate.locator:check` → `sketch.check:files`                                   |
| `sketch.check:files`         | `check`   | `files`   | `sketch.rank.11392.nodes[1]` → `separate.locator:check` → `sketch.check:files`                                   |
| `sketch.rank.7552.nodes[1]`  | `check`   | `fill`    | `sketch.rank.7552.nodes[1]` → `sketch.fill:locator` → `separate.locator:check`                                   |
| `sketch.fill:locator`        | `fill`    | `locator` | `sketch.rank.7552.nodes[1]` → `sketch.fill:locator` → `separate.locator:check`                                   |
| `sketch.fill:files`          | `fill`    | `files`   | `lane.start.locator` → `separate.locator:fill` → `sketch.fill:files` → `separate.files:check` → `lane.end.check` |
| `sketch.mode:locator`        | `mode`    | `locator` | `lane.end.check` → `lane.start.mode` → `sketch.mode:locator` → `separate.locator:check`                          |
| `sketch.events:locator`      | `events`  | `locator` | `lane.end.check` → `lane.start.events` → `sketch.events:locator` → `separate.locator:check`                      |
| `sketch.mode:files`          | `mode`    | `files`   | `lane.end.check` → `lane.start.mode` → `sketch.mode:files` → `separate.files:check`                              |
| `sketch.events:files`        | `events`  | `files`   | `lane.end.check` → `lane.start.events` → `sketch.events:files` → `separate.files:check`                          |
