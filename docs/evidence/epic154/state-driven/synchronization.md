# Post-E1 performance PR synchronization

Accepted main `2d1bba462d0df8140367bf745f8e84b6a5b7dcc6`; tree `84182aeb039bb034f1208304891d3810c3ff6e34`. Three separate worktrees. No semantic PDCA passes, no merges into main, no conflict resolutions. All published merge commits have the exact reviewed head as first parent and accepted main as second parent. Byte-identical aggregate PR patches before and after synchronization, checked by `cmp`, and clean `git diff --check`. Fresh fetch confirms exact remote trees.

| PR   | Previous reviewed head                   | Published head                           | Exact tree                               | Focused tests | Slow architecture | CI                                                                            |
| ---- | ---------------------------------------- | ---------------------------------------- | ---------------------------------------- | ------------: | ----------------: | ----------------------------------------------------------------------------- |
| #351 | 987d7b555bf00d74f3fcfc92847884ea908c9696 | c007a06a134dad849e001dd503157fa3b39130a3 | ac1228be6ce04695ec7c358c3a2e13c5b05e4540 |            39 |                 1 | [Checks](https://github.com/metronforge/concept-map/actions/runs/48405202642) |
| #353 | 4d57496459705cd8d18ccb4b9522f8efeda2a4e6 | 2ff3686dc74e63f82f645c7e65110e05791b8af3 | 3ef0abdc11a196318ae2616ab965cce7aa6352a5 |            23 |                 1 | [Checks](https://github.com/metronforge/concept-map/actions/runs/48405342208) |
| #354 | 2f5b2e05865e00f32545b2874f86ad6cde1fd761 | 6347d042c055c7172ed02b4a6d27cdb5689f95dc | c958de786813c297885d07de20b4f114fa3e0888 |            20 |                 1 | [Checks](https://github.com/metronforge/concept-map/actions/runs/48405421313) |

Each tree passed pinned changed-file Prettier, targeted ESLint, `npm run typecheck`, `npm run dependencies:check` (368 modules and 1,673 dependencies), and `npm run contracts:check`. Each focused Vitest command ran its package tests plus `test/unit/layout/exact-public.test.ts` and `test/unit/layout/exact-slices.test.ts` on one worker. Slow `boundary.slow.test.ts` first hit sandbox subprocess EPERM, then passed with permission to spawn the same executable. No full local verify was run under the campaign exception.

A read-only `git merge-tree --write-tree` detected a content conflict between #353 and #354 in `src/layout/relations/affine-state.ts`. Each PR is individually requalified against accepted E1. The second to land requires separate composition qualification.

All three exact Checks workflows succeeded, including full verify, dependency audit, Chromium, and narrow sketch controls. GitHub job logs recorded 2,404 fast unit tests in 41.1 s for #351, 2,407 in 57.1 s for #353, and 2,404 in 37.9 s for #354 against the unchanged 60 s limit. CI runs do not measure relative performance across these branches.
