# Order certificates: dagre, 0-1, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 3 → 13; rank matches: 153 → 174.

Dropped order relations: 5. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From        | To            | Checked positive cycle                                                                                                                                                                                                                  |
| ---------------------------- | ----------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.25600.nodes[2]` | `browserFx` | `pageFx`      | `edges.ctx_page` → `sketch.rank.25600.nodes[2]` → `edges.browser_ctx`                                                                                                                                                                   |
| `sketch.rank.25600.nodes[1]` | `browserFx` | `contextFx`   | `sketch.rank.25600.nodes[1]` → `edges.browser_ctx`                                                                                                                                                                                      |
| `sketch.rank.20480.nodes[1]` | `pw`        | `request`     | `edges.pw_request` → `sketch.rank.20480.nodes[1]`                                                                                                                                                                                       |
| `sketch.rank.6592.nodes[1]`  | `files`     | `dispatch`    | `sketch.rank.6592.nodes[1]` → `edges.files_dispatch`                                                                                                                                                                                    |
| `sketch.rank.3136.nodes[1]`  | `cli`       | `config`      | `sketch.rank.3136.nodes[1]` → `edges.cli_config`                                                                                                                                                                                        |
| `sketch.rank.15424.nodes[1]` | `client`    | `server`      | `edges.client_server` → `sketch.rank.15424.nodes[1]`                                                                                                                                                                                    |
| `sketch.test:client`         | `test`      | `client`      | `sketch.server:pw` → `edges.pw_request` → `sketch.request:browserFx` → `edges.browser_ctx` → `edges.ctx_page` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:client` → `edges.client_server` |
| `sketch.server:pw`           | `server`    | `pw`          | `sketch.server:pw` → `edges.pw_request` → `sketch.request:browserFx` → `edges.browser_ctx` → `edges.ctx_page` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:client` → `edges.client_server` |
| `sketch.request:browserFx`   | `request`   | `browserFx`   | `sketch.server:pw` → `edges.pw_request` → `sketch.request:browserFx` → `edges.browser_ctx` → `edges.ctx_page` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:client` → `edges.client_server` |
| `sketch.pageFx:pageRequest`  | `pageFx`    | `pageRequest` | `sketch.server:pw` → `edges.pw_request` → `sketch.request:browserFx` → `edges.browser_ctx` → `edges.ctx_page` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:client` → `edges.client_server` |
| `sketch.rank.20480.nodes[2]` | `pw`        | `yours`       | `sketch.rank.20480.nodes[2]` → `separate.pw:server` → `sketch.server:yours`                                                                                                                                                             |
| `sketch.server:yours`        | `server`    | `yours`       | `sketch.rank.20480.nodes[2]` → `separate.pw:server` → `sketch.server:yours`                                                                                                                                                             |
