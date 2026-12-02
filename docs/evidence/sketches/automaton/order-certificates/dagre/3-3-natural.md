# Order certificates: dagre, 3-3, natural

Terminal: order regression. Mapping: agrees.

Within-rank matches: 6 → 6; rank matches: 68 → 58.

Dropped order relations: 15. Lost previously matching pairs: 10; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.fixture:own`, `sketch.fixture:tests`, `sketch.fixture:reason`, `sketch.fixture:afterAll`, `sketch.hookEnd:reason`, `sketch.hookEnd:afterAll`, `sketch.own:reason`, `sketch.own:afterAll`, `sketch.tests:reason`, `sketch.tests:afterAll`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From          | To         | Checked positive cycle                                                                                                                                                         |
| ---------------------------- | ------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sketch.rank.16064.nodes[1]` | `fixture`     | `hookEnd`  | `sketch.rank.16064.nodes[1]` → `edges.hook`                                                                                                                                    |
| `sketch.rank.8384.nodes[1]`  | `read`        | `error`    | `edges.missing` → `sketch.rank.8384.nodes[1]`                                                                                                                                  |
| `sketch.hookEnd:own`         | `hookEnd`     | `own`      | `sketch.hookEnd:own` → `sketch.own:reason` → `lane.end.reason` → `lane.start.fixture` → `edges.hook`                                                                           |
| `sketch.own:reason`          | `own`         | `reason`   | `sketch.hookEnd:own` → `sketch.own:reason` → `lane.end.reason` → `lane.start.fixture` → `edges.hook`                                                                           |
| `sketch.rank.20864.nodes[1]` | `own`         | `tests`    | `separate.own:hookEnd` → `sketch.hookEnd:tests` → `sketch.rank.20864.nodes[1]`                                                                                                 |
| `sketch.hookEnd:tests`       | `hookEnd`     | `tests`    | `separate.own:hookEnd` → `sketch.hookEnd:tests` → `sketch.rank.20864.nodes[1]`                                                                                                 |
| `sketch.fixture:own`         | `fixture`     | `own`      | `separate.own:hookEnd` → `sketch.hookEnd:reason` → `lane.end.reason` → `lane.start.fixture` → `sketch.fixture:own`                                                             |
| `sketch.hookEnd:reason`      | `hookEnd`     | `reason`   | `separate.own:hookEnd` → `sketch.hookEnd:reason` → `lane.end.reason` → `lane.start.fixture` → `sketch.fixture:own`                                                             |
| `sketch.rank.25664.nodes[1]` | `reason`      | `afterAll` | `sketch.rank.25664.nodes[1]` → `separate.reason:hookEnd` → `sketch.hookEnd:afterAll`                                                                                           |
| `sketch.hookEnd:afterAll`    | `hookEnd`     | `afterAll` | `sketch.rank.25664.nodes[1]` → `separate.reason:hookEnd` → `sketch.hookEnd:afterAll`                                                                                           |
| `sketch.fixture:tests`       | `fixture`     | `tests`    | `sketch.tests:reason` → `separate.reason:hookEnd` → `lane.end.hookEnd` → `lane.start.fixture` → `sketch.fixture:tests`                                                         |
| `sketch.tests:reason`        | `tests`       | `reason`   | `sketch.tests:reason` → `separate.reason:hookEnd` → `lane.end.hookEnd` → `lane.start.fixture` → `sketch.fixture:tests`                                                         |
| `sketch.pageRequest:read`    | `pageRequest` | `read`     | `lane.start.pageRequest` → `sketch.pageRequest:read` → `edges.missing` → `sketch.error:fixture` → `sketch.fixture:reason` → `separate.reason:hookEnd` → `lane.end.hookEnd`     |
| `sketch.error:fixture`       | `error`       | `fixture`  | `lane.start.pageRequest` → `sketch.pageRequest:read` → `edges.missing` → `sketch.error:fixture` → `sketch.fixture:reason` → `separate.reason:hookEnd` → `lane.end.hookEnd`     |
| `sketch.fixture:reason`      | `fixture`     | `reason`   | `lane.start.pageRequest` → `sketch.pageRequest:read` → `edges.missing` → `sketch.error:fixture` → `sketch.fixture:reason` → `separate.reason:hookEnd` → `lane.end.hookEnd`     |
| `sketch.standalone:read`     | `standalone`  | `read`     | `lane.start.standalone` → `sketch.standalone:read` → `edges.missing` → `separate.error:fixture` → `sketch.fixture:afterAll` → `separate.afterAll:hookEnd` → `lane.end.hookEnd` |
| `sketch.fixture:afterAll`    | `fixture`     | `afterAll` | `lane.start.standalone` → `sketch.standalone:read` → `edges.missing` → `separate.error:fixture` → `sketch.fixture:afterAll` → `separate.afterAll:hookEnd` → `lane.end.hookEnd` |
| `sketch.own:afterAll`        | `own`         | `afterAll` | `sketch.own:afterAll` → `separate.afterAll:hookEnd` → `lane.end.hookEnd` → `lane.start.own`                                                                                    |
| `sketch.tests:afterAll`      | `tests`       | `afterAll` | `sketch.tests:afterAll` → `separate.afterAll:hookEnd` → `lane.end.hookEnd` → `lane.start.tests`                                                                                |
