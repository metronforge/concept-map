# Order certificates: dagre, 3-1, natural

Terminal: safety crossing. Mapping: not expressible.

Within-rank matches: 1 → 5; rank matches: 37 → 44.

Dropped order relations: 9. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation             | From        | To          | Checked positive cycle                                                                                  |
| ---------------------------- | ----------- | ----------- | ------------------------------------------------------------------------------------------------------- |
| `sketch.B:A`                 | `B`         | `A`         | `lane.start.B` → `sketch.B:A` → `sketch.A:D` → `sketch.D:C` → `sketch.C:error` → `lane.end.error`       |
| `sketch.A:D`                 | `A`         | `D`         | `lane.start.B` → `sketch.B:A` → `sketch.A:D` → `sketch.D:C` → `sketch.C:error` → `lane.end.error`       |
| `sketch.D:C`                 | `D`         | `C`         | `lane.start.B` → `sketch.B:A` → `sketch.A:D` → `sketch.D:C` → `sketch.C:error` → `lane.end.error`       |
| `sketch.C:error`             | `C`         | `error`     | `lane.start.B` → `sketch.B:A` → `sketch.A:D` → `sketch.D:C` → `sketch.C:error` → `lane.end.error`       |
| `sketch.rank.15104.nodes[1]` | `C`         | `continue`  | `sketch.continue:error` → `separate.error:C` → `sketch.rank.15104.nodes[1]`                             |
| `sketch.continue:error`      | `continue`  | `error`     | `sketch.continue:error` → `separate.error:C` → `sketch.rank.15104.nodes[1]`                             |
| `sketch.D:error`             | `D`         | `error`     | `lane.start.B` → `separate.B:A` → `separate.A:D` → `sketch.D:error` → `separate.error:C` → `lane.end.C` |
| `sketch.A:error`             | `A`         | `error`     | `separate.error:D` → `edges.dc` → `lane.end.C` → `lane.start.B` → `separate.B:A` → `sketch.A:error`     |
| `sketch.rank.7424.nodes[1]`  | `A`         | `overrides` | `sketch.overrides:error` → `separate.error:A` → `sketch.rank.7424.nodes[1]`                             |
| `sketch.overrides:error`     | `overrides` | `error`     | `sketch.overrides:error` → `separate.error:A` → `sketch.rank.7424.nodes[1]`                             |
| `sketch.B:error`             | `B`         | `error`     | `separate.error:A` → `edges.ad` → `edges.dc` → `lane.end.C` → `lane.start.B` → `sketch.B:error`         |
