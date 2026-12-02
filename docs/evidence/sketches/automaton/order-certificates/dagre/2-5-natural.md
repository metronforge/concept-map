# Order certificates: dagre, 2-5, natural

Terminal: bend limit. Mapping: disagrees.

Within-rank matches: 0 → 0; rank matches: 43 → 45.

Dropped order relations: 6. Lost previously matching pairs: 0; without a direct dropped-order record: 0.

Lost pairs are individual changes; net counts also include gained pairs. A lost pair is not itself a net regression.

Lost pairs: none.

Lost pairs without a direct drop: none.

Each cycle below was checked by restoreConflicts before recovery. IDs have their axis prefix removed by the production callback; these are diagnostic cycle names, not a standalone serialized checkRelations claim.

| Dropped relation       | From      | To        | Checked positive cycle                                                                                                                                                                    |
| ---------------------- | --------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sketch.resolve:skip`  | `resolve` | `skip`    | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
| `sketch.skip:scroll`   | `skip`    | `scroll`  | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
| `sketch.scroll:hidden` | `scroll`  | `hidden`  | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
| `sketch.hidden:point`  | `hidden`  | `point`   | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
| `sketch.point:outside` | `point`   | `outside` | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
| `sketch.outside:force` | `outside` | `force`   | `sketch.skip:scroll` → `sketch.scroll:hidden` → `sketch.hidden:point` → `sketch.point:outside` → `sketch.outside:force` → `lane.end.force` → `lane.start.resolve` → `sketch.resolve:skip` |
