# Order certificates: elk, 4-2, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 2 → 2; rank matches: 26 → 29.

Dropped order relations: 10. Lost previously matching pairs: 2; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.account:context`, `sketch.account:page`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From         | To             | Checked positive cycle                                                                                                                                   |
| ---------------------------- | ------------ | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.account:restart`     | `account`    | `restart`      | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`      |
| `sketch.context:page`        | `context`    | `page`         | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`      |
| `sketch.page:todoPage`       | `page`       | `todoPage`     | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`      |
| `sketch.todoPage:test`       | `todoPage`   | `test`         | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`      |
| `sketch.restart:context`     | `restart`    | `context`      | `edges.testAccount` → `sketch.account:restart` → `sketch.restart:context` → `sketch.context:page` → `sketch.page:todoPage` → `sketch.todoPage:test`      |
| `sketch.rank.5760.nodes[1]`  | `account`    | `browser`      | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount` |
| `sketch.browser:restart`     | `browser`    | `restart`      | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount` |
| `sketch.page:test`           | `page`       | `test`         | `sketch.rank.5760.nodes[1]` → `sketch.browser:restart` → `separate.restart:context` → `separate.context:page` → `sketch.page:test` → `edges.testAccount` |
| `sketch.account:context`     | `account`    | `context`      | `sketch.account:context` → `separate.context:page` → `separate.page:test` → `edges.testAccount`                                                          |
| `sketch.account:page`        | `account`    | `page`         | `separate.page:test` → `edges.testAccount` → `sketch.account:page`                                                                                       |
| `sketch.account:test`        | `account`    | `test`         | `edges.testAccount` → `sketch.account:test`                                                                                                              |
| `sketch.rank.38528.nodes[1]` | `validation` | `requestScope` | `edges.scope` → `sketch.rank.38528.nodes[1]`                                                                                                             |
