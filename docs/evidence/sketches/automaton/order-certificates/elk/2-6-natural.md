# Order certificates: elk, 2-6, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 4 → 4; rank matches: 85 → 87.

Dropped order relations: 2. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation          | From      | To         | Checked positive cycle                                                 |
| ------------------------- | --------- | ---------- | ---------------------------------------------------------------------- |
| `sketch.barrier:returned` | `barrier` | `returned` | `lane.end.returned` → `lane.start.barrier` → `sketch.barrier:returned` |
| `sketch.bypass:returned`  | `bypass`  | `returned` | `lane.end.returned` → `lane.start.bypass` → `sketch.bypass:returned`   |
