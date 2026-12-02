# Order certificates: elk, 1-3, natural

Terminal: order regression. Mapping: agrees.

Within-rank matches: 5 → 5; rank matches: 48 → 46.

Dropped order relations: 14. Lost previously matching pairs: 4; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: `sketch.worlds:interrupted`, `sketch.worlds:retry`, `sketch.worlds:old`, `sketch.worlds:fresh`.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation                | From          | To            | Checked positive cycle                                                                                                                                                         |
| ------------------------------- | ------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sketch.rank.15680.nodes[1]`    | `navigation`  | `worlds`      | `edges.replace` → `sketch.rank.15680.nodes[1]`                                                                                                                                 |
| `sketch.main:globals`           | `main`        | `globals`     | `sketch.globals:navigation` → `sketch.navigation:interrupted` → `sketch.interrupted:old` → `sketch.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:globals`   |
| `sketch.globals:navigation`     | `globals`     | `navigation`  | `sketch.globals:navigation` → `sketch.navigation:interrupted` → `sketch.interrupted:old` → `sketch.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:globals`   |
| `sketch.navigation:interrupted` | `navigation`  | `interrupted` | `sketch.globals:navigation` → `sketch.navigation:interrupted` → `sketch.interrupted:old` → `sketch.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:globals`   |
| `sketch.interrupted:old`        | `interrupted` | `old`         | `sketch.globals:navigation` → `sketch.navigation:interrupted` → `sketch.interrupted:old` → `sketch.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:globals`   |
| `sketch.old:stale`              | `old`         | `stale`       | `sketch.globals:navigation` → `sketch.navigation:interrupted` → `sketch.interrupted:old` → `sketch.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:globals`   |
| `sketch.main:dom`               | `main`        | `dom`         | `sketch.dom:navigation` → `separate.navigation:interrupted` → `separate.interrupted:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:dom`     |
| `sketch.dom:navigation`         | `dom`         | `navigation`  | `sketch.dom:navigation` → `separate.navigation:interrupted` → `separate.interrupted:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `sketch.main:dom`     |
| `sketch.globals:worlds`         | `globals`     | `worlds`      | `sketch.globals:worlds` → `sketch.worlds:interrupted` → `separate.interrupted:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals`     |
| `sketch.worlds:interrupted`     | `worlds`      | `interrupted` | `sketch.globals:worlds` → `sketch.worlds:interrupted` → `separate.interrupted:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals`     |
| `sketch.rank.20928.nodes[1]`    | `interrupted` | `retry`       | `separate.interrupted:worlds` → `sketch.worlds:retry` → `sketch.rank.20928.nodes[1]`                                                                                           |
| `sketch.worlds:retry`           | `worlds`      | `retry`       | `separate.interrupted:worlds` → `sketch.worlds:retry` → `sketch.rank.20928.nodes[1]`                                                                                           |
| `sketch.globals:interrupted`    | `globals`     | `interrupted` | `sketch.globals:interrupted` → `separate.interrupted:worlds` → `sketch.worlds:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals`     |
| `sketch.worlds:old`             | `worlds`      | `old`         | `sketch.globals:interrupted` → `separate.interrupted:worlds` → `sketch.worlds:old` → `separate.old:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals`     |
| `sketch.worlds:fresh`           | `worlds`      | `fresh`       | `separate.globals:interrupted` → `separate.interrupted:worlds` → `sketch.worlds:fresh` → `sketch.fresh:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals` |
| `sketch.fresh:stale`            | `fresh`       | `stale`       | `separate.globals:interrupted` → `separate.interrupted:worlds` → `sketch.worlds:fresh` → `sketch.fresh:stale` → `lane.end.stale` → `lane.start.main` → `separate.main:globals` |
