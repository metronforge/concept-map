# Order certificates: dagre, 5-2, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 1 → 6; rank matches: 59 → 59.

Dropped order relations: 21. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From        | To          | Checked positive cycle                                                                                                                                                                                                           |
| ---------------------------- | ----------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.21504.nodes[1]` | `ids`       | `workers`   | `edges.offset` → `sketch.rank.21504.nodes[1]`                                                                                                                                                                                    |
| `sketch.list:callback`       | `list`      | `callback`  | `sketch.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:callback` → `sketch.callback:resources` → `sketch.resources:ids` → `sketch.ids:replay`                                                             |
| `sketch.callback:resources`  | `callback`  | `resources` | `sketch.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:callback` → `sketch.callback:resources` → `sketch.resources:ids` → `sketch.ids:replay`                                                             |
| `sketch.resources:ids`       | `resources` | `ids`       | `sketch.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:callback` → `sketch.callback:resources` → `sketch.resources:ids` → `sketch.ids:replay`                                                             |
| `sketch.ids:replay`          | `ids`       | `replay`    | `sketch.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:callback` → `sketch.callback:resources` → `sketch.resources:ids` → `sketch.ids:replay`                                                             |
| `sketch.replay:passed`       | `replay`    | `passed`    | `sketch.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:callback` → `sketch.callback:resources` → `sketch.resources:ids` → `sketch.ids:replay`                                                             |
| `sketch.rank.17408.nodes[1]` | `resources` | `sorted`    | `sketch.sorted:ids` → `separate.ids:resources` → `sketch.rank.17408.nodes[1]`                                                                                                                                                    |
| `sketch.sorted:ids`          | `sorted`    | `ids`       | `sketch.sorted:ids` → `separate.ids:resources` → `sketch.rank.17408.nodes[1]`                                                                                                                                                    |
| `sketch.callback:sorted`     | `callback`  | `sorted`    | `sketch.workers:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `separate.list:callback` → `sketch.callback:sorted` → `separate.sorted:ids` → `separate.ids:resources` → `sketch.resources:workers` |
| `sketch.resources:workers`   | `resources` | `workers`   | `sketch.workers:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `separate.list:callback` → `sketch.callback:sorted` → `separate.sorted:ids` → `separate.ids:resources` → `sketch.resources:workers` |
| `sketch.workers:replay`      | `workers`   | `replay`    | `sketch.workers:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `separate.list:callback` → `sketch.callback:sorted` → `separate.sorted:ids` → `separate.ids:resources` → `sketch.resources:workers` |
| `sketch.rank.13312.nodes[1]` | `callback`  | `zip`       | `separate.sorted:callback` → `sketch.rank.13312.nodes[1]` → `sketch.zip:sorted`                                                                                                                                                  |
| `sketch.zip:sorted`          | `zip`       | `sorted`    | `separate.sorted:callback` → `sketch.rank.13312.nodes[1]` → `sketch.zip:sorted`                                                                                                                                                  |
| `sketch.list:sorted`         | `list`      | `sorted`    | `sketch.resources:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:sorted` → `separate.sorted:callback` → `sketch.callback:ids` → `edges.offset` → `separate.workers:resources`         |
| `sketch.callback:ids`        | `callback`  | `ids`       | `sketch.resources:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:sorted` → `separate.sorted:callback` → `sketch.callback:ids` → `edges.offset` → `separate.workers:resources`         |
| `sketch.resources:replay`    | `resources` | `replay`    | `sketch.resources:replay` → `separate.replay:passed` → `lane.end.passed` → `lane.start.list` → `sketch.list:sorted` → `separate.sorted:callback` → `sketch.callback:ids` → `edges.offset` → `separate.workers:resources`         |
| `sketch.rank.9216.nodes[1]`  | `list`      | `blob`      | `separate.sorted:list` → `sketch.rank.9216.nodes[1]` → `sketch.blob:sorted`                                                                                                                                                      |
| `sketch.blob:sorted`         | `blob`      | `sorted`    | `separate.sorted:list` → `sketch.rank.9216.nodes[1]` → `sketch.blob:sorted`                                                                                                                                                      |
| `sketch.list:ids`            | `list`      | `ids`       | `separate.sorted:list` → `sketch.list:ids` → `separate.ids:callback` → `sketch.callback:workers` → `separate.workers:resources` → `sketch.resources:passed` → `lane.end.passed` → `lane.start.sorted`                            |
| `sketch.callback:workers`    | `callback`  | `workers`   | `separate.sorted:list` → `sketch.list:ids` → `separate.ids:callback` → `sketch.callback:workers` → `separate.workers:resources` → `sketch.resources:passed` → `lane.end.passed` → `lane.start.sorted`                            |
| `sketch.resources:passed`    | `resources` | `passed`    | `separate.sorted:list` → `sketch.list:ids` → `separate.ids:callback` → `sketch.callback:workers` → `separate.workers:resources` → `sketch.resources:passed` → `lane.end.passed` → `lane.start.sorted`                            |
| `sketch.callback:replay`     | `callback`  | `replay`    | `lane.end.passed` → `lane.start.sorted` → `separate.sorted:blob` → `edges.save` → `sketch.zip:ids` → `separate.ids:callback` → `sketch.callback:replay` → `separate.replay:passed`                                               |
| `sketch.zip:ids`             | `zip`       | `ids`       | `lane.end.passed` → `lane.start.sorted` → `separate.sorted:blob` → `edges.save` → `sketch.zip:ids` → `separate.ids:callback` → `sketch.callback:replay` → `separate.replay:passed`                                               |
| `sketch.blob:ids`            | `blob`      | `ids`       | `separate.sorted:blob` → `sketch.blob:ids` → `separate.ids:zip` → `sketch.zip:workers` → `separate.workers:resources` → `separate.resources:passed` → `lane.end.passed` → `lane.start.sorted`                                    |
| `sketch.zip:workers`         | `zip`       | `workers`   | `separate.sorted:blob` → `sketch.blob:ids` → `separate.ids:zip` → `sketch.zip:workers` → `separate.workers:resources` → `separate.resources:passed` → `lane.end.passed` → `lane.start.sorted`                                    |
