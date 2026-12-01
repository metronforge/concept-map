# Order certificates: dagre, 4-2, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 2 → 2; rank matches: 26 → 27.

Dropped order relations: 12. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From         | To             | Checked positive cycle                                                                                                                                                     |
| ---------------------------- | ------------ | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.account:restart`     | `account`    | `restart`      | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`                        |
| `sketch.context:page`        | `context`    | `page`         | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`                        |
| `sketch.page:todoPage`       | `page`       | `todoPage`     | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`                        |
| `sketch.todoPage:test`       | `todoPage`   | `test`         | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`                        |
| `sketch.restart:context`     | `restart`    | `context`      | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`                        |
| `sketch.rank.5760.nodes[1]`  | `account`    | `browser`      | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount`                   |
| `sketch.browser:restart`     | `browser`    | `restart`      | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount`                   |
| `sketch.page:test`           | `page`       | `test`         | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount`                   |
| `sketch.account:context`     | `account`    | `context`      | `sketch.context:test` → `edges.testAccount` → `sketch.account:context`                                                                                                     |
| `sketch.context:test`        | `context`    | `test`         | `sketch.context:test` → `edges.testAccount` → `sketch.account:context`                                                                                                     |
| `sketch.account:test`        | `account`    | `test`         | `sketch.account:test` → `edges.testAccount`                                                                                                                                |
| `sketch.rank.38528.nodes[1]` | `validation` | `requestScope` | `sketch.rank.38528.nodes[1]` → `edges.scope`                                                                                                                               |
| `sketch.account:page`        | `account`    | `page`         | `separate.context:test` → `edges.testAccount` → `sketch.account:page` → `separate.page:todoPage` → `lane.end.todoPage` → `lane.start.restart` → `separate.restart:context` |
| `sketch.account:todoPage`    | `account`    | `todoPage`     | `lane.end.todoPage` → `lane.start.restart` → `separate.restart:context` → `separate.context:page` → `separate.page:account` → `sketch.account:todoPage`                    |
