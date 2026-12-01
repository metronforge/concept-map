# Order certificates: elk, 4-6, natural

Terminal: joint selected. Mapping: disagrees.

Within-rank matches: 4 → 4; rank matches: 35 → 37.

Dropped order relations: 8. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From       | To         | Checked positive cycle                                                                                                                                                                          |
| ---------------------------- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.16000.nodes[1]` | `fixture`  | `ownSetup` | `edges.fixture_setup` → `sketch.rank.16000.nodes[1]`                                                                                                                                            |
| `sketch.rank.4224.nodes[1]`  | `test`     | `setup`    | `edges.test_setup` → `sketch.rank.4224.nodes[1]`                                                                                                                                                |
| `sketch.rank.10112.nodes[1]` | `elapsed`  | `body`     | `sketch.rank.10112.nodes[1]` → `edges.elapsed_body`                                                                                                                                             |
| `sketch.rank.32768.nodes[1]` | `action`   | `expired`  | `edges.action_expired` → `sketch.rank.32768.nodes[1]`                                                                                                                                           |
| `sketch.setup:elapsed`       | `setup`    | `elapsed`  | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `edges.test_setup` → `sketch.setup:elapsed` → `edges.elapsed_body` → `sketch.body:fixture` → `edges.fixture_setup`             |
| `sketch.body:fixture`        | `body`     | `fixture`  | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `edges.test_setup` → `sketch.setup:elapsed` → `edges.elapsed_body` → `sketch.body:fixture` → `edges.fixture_setup`             |
| `sketch.ownSetup:after`      | `ownSetup` | `after`    | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `edges.test_setup` → `sketch.setup:elapsed` → `edges.elapsed_body` → `sketch.body:fixture` → `edges.fixture_setup`             |
| `sketch.test:elapsed`        | `test`     | `elapsed`  | `sketch.test:elapsed` → `separate.elapsed:setup` → `sketch.setup:fixture` → `separate.fixture:body` → `sketch.body:ownSetup` → `separate.ownSetup:after` → `lane.end.after` → `lane.start.test` |
| `sketch.setup:fixture`       | `setup`    | `fixture`  | `sketch.test:elapsed` → `separate.elapsed:setup` → `sketch.setup:fixture` → `separate.fixture:body` → `sketch.body:ownSetup` → `separate.ownSetup:after` → `lane.end.after` → `lane.start.test` |
| `sketch.body:ownSetup`       | `body`     | `ownSetup` | `sketch.test:elapsed` → `separate.elapsed:setup` → `sketch.setup:fixture` → `separate.fixture:body` → `sketch.body:ownSetup` → `separate.ownSetup:after` → `lane.end.after` → `lane.start.test` |
| `sketch.test:setup`          | `test`     | `setup`    | `sketch.test:setup` → `separate.setup:fixture` → `sketch.fixture:ownSetup` → `lane.end.ownSetup` → `engine.test`                                                                                |
| `sketch.fixture:ownSetup`    | `fixture`  | `ownSetup` | `sketch.test:setup` → `separate.setup:fixture` → `sketch.fixture:ownSetup` → `lane.end.ownSetup` → `engine.test`                                                                                |
