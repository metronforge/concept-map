# Order certificates: dagre, 4-6, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 0 → 3; rank matches: 33 → 33.

Dropped order relations: 13. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From       | To         | Checked positive cycle                                                                                                                                                          |
| ---------------------------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.16000.nodes[1]` | `fixture`  | `ownSetup` | `edges.fixture_setup` → `sketch.rank.16000.nodes[1]`                                                                                                                            |
| `sketch.rank.4224.nodes[1]`  | `test`     | `setup`    | `edges.test_setup` → `sketch.rank.4224.nodes[1]`                                                                                                                                |
| `sketch.rank.10112.nodes[1]` | `elapsed`  | `body`     | `sketch.rank.10112.nodes[1]` → `edges.elapsed_body`                                                                                                                             |
| `sketch.rank.32768.nodes[1]` | `action`   | `expired`  | `edges.action_expired` → `sketch.rank.32768.nodes[1]`                                                                                                                           |
| `sketch.setup:elapsed`       | `setup`    | `elapsed`  | `lane.end.ownSetup` → `lane.start.test` → `edges.test_setup` → `sketch.setup:elapsed` → `edges.elapsed_body` → `sketch.body:fixture` → `edges.fixture_setup`                    |
| `sketch.body:fixture`        | `body`     | `fixture`  | `lane.end.ownSetup` → `lane.start.test` → `edges.test_setup` → `sketch.setup:elapsed` → `edges.elapsed_body` → `sketch.body:fixture` → `edges.fixture_setup`                    |
| `sketch.test:elapsed`        | `test`     | `elapsed`  | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `sketch.test:elapsed` → `sketch.elapsed:fixture` → `separate.fixture:body` → `sketch.body:ownSetup`            |
| `sketch.elapsed:fixture`     | `elapsed`  | `fixture`  | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `sketch.test:elapsed` → `sketch.elapsed:fixture` → `separate.fixture:body` → `sketch.body:ownSetup`            |
| `sketch.body:ownSetup`       | `body`     | `ownSetup` | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `sketch.test:elapsed` → `sketch.elapsed:fixture` → `separate.fixture:body` → `sketch.body:ownSetup`            |
| `sketch.ownSetup:after`      | `ownSetup` | `after`    | `sketch.ownSetup:after` → `lane.end.after` → `lane.start.test` → `sketch.test:elapsed` → `sketch.elapsed:fixture` → `separate.fixture:body` → `sketch.body:ownSetup`            |
| `sketch.setup:fixture`       | `setup`    | `fixture`  | `sketch.ownSetup:teardown` → `lane.end.teardown` → `lane.start.test` → `edges.test_setup` → `sketch.setup:fixture` → `separate.fixture:body` → `separate.body:ownSetup`         |
| `sketch.ownSetup:teardown`   | `ownSetup` | `teardown` | `sketch.ownSetup:teardown` → `lane.end.teardown` → `lane.start.test` → `edges.test_setup` → `sketch.setup:fixture` → `separate.fixture:body` → `separate.body:ownSetup`         |
| `sketch.test:fixture`        | `test`     | `fixture`  | `sketch.test:fixture` → `separate.fixture:body` → `sketch.body:teardown` → `separate.teardown:ownSetup` → `lane.end.ownSetup` → `lane.start.test`                               |
| `sketch.body:teardown`       | `body`     | `teardown` | `sketch.test:fixture` → `separate.fixture:body` → `sketch.body:teardown` → `separate.teardown:ownSetup` → `lane.end.ownSetup` → `lane.start.test`                               |
| `sketch.rank.23168.nodes[1]` | `after`    | `teardown` | `separate.teardown:ownSetup` → `lane.end.ownSetup` → `lane.start.test` → `separate.test:fixture` → `separate.fixture:body` → `sketch.body:after` → `sketch.rank.23168.nodes[1]` |
| `sketch.body:after`          | `body`     | `after`    | `separate.teardown:ownSetup` → `lane.end.ownSetup` → `lane.start.test` → `separate.test:fixture` → `separate.fixture:body` → `sketch.body:after` → `sketch.rank.23168.nodes[1]` |
| `sketch.fixture:ownSetup`    | `fixture`  | `ownSetup` | `sketch.after:teardown` → `separate.teardown:body` → `lane.end.body` → `lane.start.fixture` → `sketch.fixture:ownSetup` → `separate.ownSetup:after`                             |
| `sketch.after:teardown`      | `after`    | `teardown` | `sketch.after:teardown` → `separate.teardown:body` → `lane.end.body` → `lane.start.fixture` → `sketch.fixture:ownSetup` → `separate.ownSetup:after`                             |
