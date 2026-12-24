# Quality baseline

The [six hand drawings](book/README.md) and [three examples with each engine](examples.json)
have frozen server reports. The tests compare every recorded drawing field,
including tight contacts. The reports predate the background-arrow hint.
The reference geometry includes two lines through a box in 0-1 and shared
segments in 0-1 and 2-1. Crossings alone add no hard defect.

Use `npm run build` then `npx vitest run test/unit/report/check.test.ts` to
compare current results. The server uses font tables. The player can refine
labels after fonts load and move conflicting labels into the step panel.
