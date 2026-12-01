# Order certificates: elk, 0-1, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 11 → 13; rank matches: 163 → 166.

Dropped order relations: 20. Lost previously matching pairs: 2; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.server:pageRequest`, `sketch.contextFx:pageRequest`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation               | From          | To            | Checked positive cycle                                                                                                                                                                                        |
| ------------------------------ | ------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.25600.nodes[2]`   | `browserFx`   | `pageFx`      | `edges.ctx_page` → `sketch.rank.25600.nodes[2]` → `edges.browser_ctx`                                                                                                                                         |
| `sketch.rank.15424.nodes[1]`   | `client`      | `server`      | `edges.client_server` → `sketch.rank.15424.nodes[1]`                                                                                                                                                          |
| `sketch.test:client`           | `test`        | `client`      | `lane.start.test` → `sketch.test:client` → `edges.client_server` → `sketch.server:pw` → `sketch.pw:contextFx` → `edges.ctx_page` → `lane.end.pageFx`                                                          |
| `sketch.server:pw`             | `server`      | `pw`          | `lane.start.test` → `sketch.test:client` → `edges.client_server` → `sketch.server:pw` → `sketch.pw:contextFx` → `edges.ctx_page` → `lane.end.pageFx`                                                          |
| `sketch.pw:contextFx`          | `pw`          | `contextFx`   | `lane.start.test` → `sketch.test:client` → `edges.client_server` → `sketch.server:pw` → `sketch.pw:contextFx` → `edges.ctx_page` → `lane.end.pageFx`                                                          |
| `sketch.rank.20480.nodes[1]`   | `pw`          | `request`     | `sketch.rank.20480.nodes[1]` → `separate.pw:server` → `sketch.server:request`                                                                                                                                 |
| `sketch.server:request`        | `server`      | `request`     | `sketch.rank.20480.nodes[1]` → `separate.pw:server` → `sketch.server:request`                                                                                                                                 |
| `sketch.rank.20480.nodes[2]`   | `pw`          | `yours`       | `sketch.rank.20480.nodes[2]` → `separate.pw:server` → `sketch.server:yours`                                                                                                                                   |
| `sketch.server:yours`          | `server`      | `yours`       | `sketch.rank.20480.nodes[2]` → `separate.pw:server` → `sketch.server:yours`                                                                                                                                   |
| `sketch.client:pw`             | `client`      | `pw`          | `lane.start.test` → `separate.test:client` → `sketch.client:pw` → `separate.pw:server` → `sketch.server:contextFx` → `edges.ctx_page` → `lane.end.pageFx`                                                     |
| `sketch.server:contextFx`      | `server`      | `contextFx`   | `lane.start.test` → `separate.test:client` → `sketch.client:pw` → `separate.pw:server` → `sketch.server:contextFx` → `edges.ctx_page` → `lane.end.pageFx`                                                     |
| `sketch.test:pw`               | `test`        | `pw`          | `lane.start.test` → `sketch.test:pw` → `separate.pw:client` → `sketch.client:request` → `separate.request:server` → `sketch.server:pageFx` → `lane.end.pageFx`                                                |
| `sketch.client:request`        | `client`      | `request`     | `lane.start.test` → `sketch.test:pw` → `separate.pw:client` → `sketch.client:request` → `separate.request:server` → `sketch.server:pageFx` → `lane.end.pageFx`                                                |
| `sketch.server:pageFx`         | `server`      | `pageFx`      | `lane.start.test` → `sketch.test:pw` → `separate.pw:client` → `sketch.client:request` → `separate.request:server` → `sketch.server:pageFx` → `lane.end.pageFx`                                                |
| `sketch.client:yours`          | `client`      | `yours`       | `edges.ctx_page` → `lane.end.pageFx` → `lane.start.pw` → `separate.pw:client` → `sketch.client:yours` → `separate.yours:server` → `sketch.server:browserFx` → `edges.browser_ctx`                             |
| `sketch.server:browserFx`      | `server`      | `browserFx`   | `edges.ctx_page` → `lane.end.pageFx` → `lane.start.pw` → `separate.pw:client` → `sketch.client:yours` → `separate.yours:server` → `sketch.server:browserFx` → `edges.browser_ctx`                             |
| `sketch.test:yours`            | `test`        | `yours`       | `separate.server:pageFx` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:yours` → `separate.yours:client` → `sketch.client:browserFx` → `separate.browserFx:server` |
| `sketch.client:browserFx`      | `client`      | `browserFx`   | `separate.server:pageFx` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:yours` → `separate.yours:client` → `sketch.client:browserFx` → `separate.browserFx:server` |
| `sketch.pageFx:pageRequest`    | `pageFx`      | `pageRequest` | `separate.server:pageFx` → `sketch.pageFx:pageRequest` → `lane.end.pageRequest` → `lane.start.test` → `sketch.test:yours` → `separate.yours:client` → `sketch.client:browserFx` → `separate.browserFx:server` |
| `sketch.rank.29504.nodes[1]`   | `pageRequest` | `apiCookies`  | `sketch.rank.29504.nodes[1]` → `separate.pageRequest:pageFx` → `sketch.pageFx:apiCookies`                                                                                                                     |
| `sketch.pageFx:apiCookies`     | `pageFx`      | `apiCookies`  | `sketch.rank.29504.nodes[1]` → `separate.pageRequest:pageFx` → `sketch.pageFx:apiCookies`                                                                                                                     |
| `sketch.rank.25600.nodes[1]`   | `browserFx`   | `contextFx`   | `sketch.rank.25600.nodes[1]` → `edges.browser_ctx`                                                                                                                                                            |
| `sketch.rank.6592.nodes[1]`    | `files`       | `dispatch`    | `edges.files_dispatch` → `sketch.rank.6592.nodes[1]`                                                                                                                                                          |
| `sketch.rank.3136.nodes[1]`    | `cli`         | `config`      | `edges.cli_config` → `sketch.rank.3136.nodes[1]`                                                                                                                                                              |
| `sketch.test:request`          | `test`        | `request`     | `sketch.request:browserFx` → `edges.browser_ctx` → `sketch.contextFx:pageRequest` → `separate.pageRequest:pageFx` → `lane.end.pageFx` → `lane.start.test` → `sketch.test:request`                             |
| `sketch.request:browserFx`     | `request`     | `browserFx`   | `sketch.request:browserFx` → `edges.browser_ctx` → `sketch.contextFx:pageRequest` → `separate.pageRequest:pageFx` → `lane.end.pageFx` → `lane.start.test` → `sketch.test:request`                             |
| `sketch.contextFx:pageRequest` | `contextFx`   | `pageRequest` | `sketch.request:browserFx` → `edges.browser_ctx` → `sketch.contextFx:pageRequest` → `separate.pageRequest:pageFx` → `lane.end.pageFx` → `lane.start.test` → `sketch.test:request`                             |
| `sketch.server:pageRequest`    | `server`      | `pageRequest` | `separate.request:server` → `sketch.server:pageRequest` → `separate.pageRequest:pageFx` → `lane.end.pageFx` → `lane.start.test` → `separate.test:request`                                                     |
