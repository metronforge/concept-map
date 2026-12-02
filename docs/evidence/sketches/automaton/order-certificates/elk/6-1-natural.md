# Order certificates: elk, 6-1, natural

Terminal: order regression. Mapping: agrees.

Within-rank matches: 6 → 4; rank matches: 67 → 65.

Dropped order relations: 9. Lost previously matching pairs: 4; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.chunk:calls`, `sketch.network:api`, `sketch.chunk:api`, `sketch.chunk:apiReset`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To         | Checked positive cycle                                                                                                                      |
| ---------------------------- | --------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.10112.nodes[1]` | `chunk`   | `calls`    | `edges.calls` → `sketch.rank.10112.nodes[1]`                                                                                                |
| `sketch.calls:network`       | `calls`   | `network`  | `edges.calls` → `sketch.calls:network` → `sketch.network:apiReset` → `lane.end.apiReset` → `lane.start.chunk`                               |
| `sketch.network:apiReset`    | `network` | `apiReset` | `edges.calls` → `sketch.calls:network` → `sketch.network:apiReset` → `lane.end.apiReset` → `lane.start.chunk`                               |
| `sketch.rank.14976.nodes[1]` | `network` | `api`      | `sketch.api:apiReset` → `separate.apiReset:network` → `sketch.rank.14976.nodes[1]`                                                          |
| `sketch.api:apiReset`        | `api`     | `apiReset` | `sketch.api:apiReset` → `separate.apiReset:network` → `sketch.rank.14976.nodes[1]`                                                          |
| `sketch.calls:apiReset`      | `calls`   | `apiReset` | `separate.apiReset:network` → `lane.end.network` → `lane.start.chunk` → `edges.calls` → `sketch.calls:apiReset`                             |
| `sketch.chunk:apiReset`      | `chunk`   | `apiReset` | `separate.apiReset:calls` → `lane.end.calls` → `lane.start.chunk` → `sketch.chunk:apiReset`                                                 |
| `sketch.chunk:calls`         | `chunk`   | `calls`    | `separate.apiReset:chunk` → `sketch.chunk:calls` → `lane.end.calls` → `lane.start.network` → `sketch.network:api` → `separate.api:apiReset` |
| `sketch.network:api`         | `network` | `api`      | `separate.apiReset:chunk` → `sketch.chunk:calls` → `lane.end.calls` → `lane.start.network` → `sketch.network:api` → `separate.api:apiReset` |
| `sketch.calls:api`           | `calls`   | `api`      | `separate.apiReset:calls` → `sketch.calls:api` → `lane.end.api` → `lane.start.apiReset`                                                     |
| `sketch.chunk:api`           | `chunk`   | `api`      | `sketch.chunk:api` → `separate.api:calls` → `lane.end.calls` → `lane.start.chunk`                                                           |
