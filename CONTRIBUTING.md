# Contributing

Pull request titles, commit messages and the changelog follow
[AGENTS.md](AGENTS.md); the rules there apply to people as well as agents.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision records in
[docs/adr/](docs/adr/) first. Known debt is listed in
[docs/DEBT.md](docs/DEBT.md).

## Checks

```sh
npm ci                 # also installs the pre-push hook
npm run verify         # format, lint, types, dependency rule, unit tests, API report, budgets, package
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
npm run test:mutation  # report only; weekly in CI
```

The pre-push hook runs `verify` only. Browser tests run in CI, on Node 24, in
all three browsers; locally run them only to reproduce a CI failure. In a sandbox with another Chromium build set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

## Full critical-module mutation run

The weekly CI baseline above stays unchanged. On the author's laptop, run
this once a week and before a release, after `npm ci`:

```sh
bash scripts/mutation-full.sh
```

The script builds the package, then tests all critical checker, relation,
reference and URL-policy files in one incremental Stryker run, using both
fast and slow unit suites. String mutants remain enabled; there is no
blocking score floor. This can take tens of minutes on the first run.
Later runs reuse unchanged results.

The incremental file (`incremental.json`), JSON report (`mutation.json`) and
HTML report (`mutation.html`) stay under `~/.cache/concept-map-mutation/`,
outside the repository. Each completed run replaces the reports and prints
per-file counts, including timeouts and errors. A failed run exits nonzero
without printing a summary; existing reports may then be from an older run.
Delete `incremental.json` to force a fresh run.

## Provenance of the code

The player was extracted with its history from the book _The Illustrated
Playwright_ (metronforge-site-dev `81af868`) with git-filter-repo. The extraction
log is [docs/LOG.md](docs/LOG.md).

`test/fixtures/book-maps.json` holds the 23 maps of the book, exported once
by a script in the book repository:

```sh
cd illustrated-playwright
node scripts/export-concept-maps.mjs /path/to/concept-map/test/fixtures/book-maps.json
```

`test/fixtures/render-golden.json` freezes 1,050 rendered outputs from before
the extraction. It is a regression oracle and is never regenerated from this
library.

## Releases

See [RELEASING.md](RELEASING.md).
