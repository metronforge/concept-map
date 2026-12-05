Light mode (LOOP_LIGHT is set): another loop shares this machine, so this one
must stay small. It replaces the full-verify rule in step 4.

- Use one test worker: `npx vitest related <files> --run --maxWorkers=1`.
- Do not run `npm run verify`, `npm test`, `npm run build`, the size check,
  the sketch scorers, Stryker or any browser test.
- Each iteration and before DONE: `npm run typecheck`, `npx eslint <changed
files>`, `npx prettier --check <changed files>`, `npm run contracts:check`
  and the related unit tests above.
- The script pushes without the pre-push hook. CI on the draft pull request is
  the full check; say in pr.md which checks ran locally and that the full
  suite ran only in CI.
