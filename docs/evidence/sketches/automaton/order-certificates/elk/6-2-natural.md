# Order certificates: elk, 6-2, natural

Terminal: no improvement. Mapping: disagrees.

Within-rank matches: 6 → 6; rank matches: 60 → 60.

Dropped order relations: 6. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation       | From    | To        | Checked positive cycle                                                                |
| ---------------------- | ------- | --------- | ------------------------------------------------------------------------------------- |
| `sketch.mode:check`    | `mode`  | `check`   | `sketch.check:locator` → `lane.end.locator` → `lane.start.mode` → `sketch.mode:check` |
| `sketch.check:locator` | `check` | `locator` | `sketch.check:locator` → `lane.end.locator` → `lane.start.mode` → `sketch.mode:check` |
| `sketch.mode:fill`     | `mode`  | `fill`    | `sketch.fill:locator` → `lane.end.locator` → `lane.start.mode` → `sketch.mode:fill`   |
| `sketch.fill:locator`  | `fill`  | `locator` | `sketch.fill:locator` → `lane.end.locator` → `lane.start.mode` → `sketch.mode:fill`   |
| `sketch.check:files`   | `check` | `files`   | `sketch.check:files` → `lane.end.files` → `lane.start.mode` → `separate.mode:check`   |
| `sketch.fill:files`    | `fill`  | `files`   | `sketch.fill:files` → `lane.end.files` → `lane.start.mode` → `separate.mode:fill`     |
