# Order certificates: dagre, 2-2, natural

Terminal: crossing regression. Mapping: disagrees.

Within-rank matches: 0 → 0; rank matches: 52 → 52.

Dropped order relations: 6. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation    | From   | To       | Checked positive cycle                                                                                                      |
| ------------------- | ------ | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `sketch.role:text`  | `role` | `text`   | `sketch.role:text` → `sketch.text:nth` → `sketch.nth:has` → `sketch.has:button` → `lane.end.button` → `lane.start.role`     |
| `sketch.text:nth`   | `text` | `nth`    | `sketch.role:text` → `sketch.text:nth` → `sketch.nth:has` → `sketch.has:button` → `lane.end.button` → `lane.start.role`     |
| `sketch.nth:has`    | `nth`  | `has`    | `sketch.role:text` → `sketch.text:nth` → `sketch.nth:has` → `sketch.has:button` → `lane.end.button` → `lane.start.role`     |
| `sketch.has:button` | `has`  | `button` | `sketch.role:text` → `sketch.text:nth` → `sketch.nth:has` → `sketch.has:button` → `lane.end.button` → `lane.start.role`     |
| `sketch.text:has`   | `text` | `has`    | `separate.role:text` → `sketch.text:has` → `separate.has:nth` → `sketch.nth:button` → `lane.end.button` → `lane.start.role` |
| `sketch.nth:button` | `nth`  | `button` | `separate.role:text` → `sketch.text:has` → `separate.has:nth` → `sketch.nth:button` → `lane.end.button` → `lane.start.role` |
