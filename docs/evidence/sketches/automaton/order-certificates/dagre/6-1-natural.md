# Order certificates: dagre, 6-1, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 6 → 6; rank matches: 63 → 65.

Dropped order relations: 7. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From      | To         | Checked positive cycle                                                                                           |
| ---------------------------- | --------- | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| `sketch.rank.10112.nodes[1]` | `chunk`   | `calls`    | `edges.calls` → `sketch.rank.10112.nodes[1]`                                                                     |
| `sketch.calls:network`       | `calls`   | `network`  | `edges.calls` → `sketch.calls:network` → `sketch.network:apiReset` → `lane.end.apiReset` → `lane.start.chunk`    |
| `sketch.network:apiReset`    | `network` | `apiReset` | `edges.calls` → `sketch.calls:network` → `sketch.network:apiReset` → `lane.end.apiReset` → `lane.start.chunk`    |
| `sketch.rank.14976.nodes[1]` | `network` | `api`      | `sketch.api:apiReset` → `separate.apiReset:network` → `sketch.rank.14976.nodes[1]`                               |
| `sketch.api:apiReset`        | `api`     | `apiReset` | `sketch.api:apiReset` → `separate.apiReset:network` → `sketch.rank.14976.nodes[1]`                               |
| `sketch.calls:apiReset`      | `calls`   | `apiReset` | `lane.start.chunk` → `edges.calls` → `sketch.calls:apiReset` → `separate.apiReset:network` → `lane.end.network`  |
| `sketch.chunk:apiReset`      | `chunk`   | `apiReset` | `sketch.calls:api` → `lane.end.api` → `lane.start.chunk` → `sketch.chunk:apiReset` → `separate.apiReset:calls`   |
| `sketch.calls:api`           | `calls`   | `api`      | `sketch.calls:api` → `lane.end.api` → `lane.start.chunk` → `sketch.chunk:apiReset` → `separate.apiReset:calls`   |
| `sketch.chunk:api`           | `chunk`   | `api`      | `separate.api:calls` → `lane.end.calls` → `lane.start.apiReset` → `separate.apiReset:chunk` → `sketch.chunk:api` |
