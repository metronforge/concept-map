# Contributing

Pull request titles, commit messages and the changelog follow
[AGENTS.md](AGENTS.md); the rules there apply to people as well as agents.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision records in
[the decisions that concern your change](docs/adr/) first. Known debt is listed in
[docs/DEBT.md](docs/DEBT.md).

## Checks

```sh
npm ci                 # also installs the pre-push hook
npm run verify         # format, lint, types, dependency rule, unit tests, API report, budgets, package
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
npm run test:mutation  # report only; monthly in CI
```

The pre-push hook runs `verify` only. Browser tests run in CI, on Node 24, in
all three browsers; locally run them only to reproduce a CI failure. In a sandbox with another Chromium build set
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

After `npm run build`, run `node scripts/sketches/baseline.mjs` to check all
24 frozen drawings. Depth is measured against the approved baseline on `main`.
Only the author may re-approve it with `--approve`, in the pull request that
changes it, listing the affected cases and the reason.

## Dependency security

The **Dependency audit** CI job fails on any reported production vulnerability
(`npm audit --omit=dev --audit-level=info`). The same job
reports vulnerabilities in the full dependency tree, including development
tools, without failing the check on those findings (`--audit-level=none`).
A failed request to the audit service still fails the check.

Peers are also development dependencies in this repository, so npm omits
all three from the production audit. A second blocking audit uses a temporary
consumer manifest containing the exact peer versions tested in the lockfile,
including optional layout engines, and resolves their dependencies without
running install scripts. This checks the tested versions, not every version
allowed by the peer ranges. Audit service failures also fail this step.

The scoped overrides in `package.json` keep API Extractor and Stryker on
`minimatch` 11.0.11 or later, and `typed-rest-client` on `qs` 6.17.1 or
later. Their upstream dependency constraints still select affected releases.
Remove an override when its parent selects a patched version itself, then
check a clean install, both audits, and `npm run verify`. The `minimatch`
overrides cross a major version; also check Stryker configuration and file
matching without starting a mutation run.

To have GitHub open pull requests for known vulnerabilities, the repository
owner can enable the dependency graph, Dependabot alerts, and Dependabot
security updates under **Settings → Advanced Security**.
[GitHub's Dependabot setup guide](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-security-updates)

## Full critical-module mutation run

Mutation testing is expensive, so it runs **at most once a month**: the CI
baseline on the first day of the month, and this full run on the author's
laptop once a month (before a release only if the last run is older than a
month), after `npm ci`:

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

## Contributions from outside the project

Pull requests from anyone are welcome. Open an issue first for anything larger
than a small fix, so the approach can be agreed before you write code.

**Licence.** The project is released under the MIT License (see
[LICENSE](LICENSE)). By opening a pull request you confirm that you have the
right to submit the change and that it is licensed under the same terms.

**How external pull requests are reviewed.**

- GitHub runs CI for a first-time contributor only after a maintainer approves
  the run. The maintainer reads the whole diff before approving.
- CI for pull requests from forks has a read-only token and no repository
  secrets; publishing to npm happens only from `main`.
- Changes to the supply chain need an explicit maintainer review and, from a
  first-time contributor, an agreed issue beforehand: `.github/`,
  `package.json`, `package-lock.json`, `scripts/`, `.githooks/`, build and
  test configuration (`tsconfig*.json`, `vite*`, `vitest*`, `playwright*`,
  `stryker*`, `.size-limit.js`) and release configuration
  (`release-please-*`). A pull request that touches them without that is
  closed with an explanation.
- Changes written with coding agents are welcome on the same terms. Say so in
  the description, and describe what you ran and what you checked yourself.
- The rules for titles, commits, the description and the changelog block in
  [AGENTS.md](AGENTS.md) apply to every pull request.

## Provenance of the code

The player was extracted with its history from the book _The Illustrated
Playwright_ (metronforge-site-dev `81af868`) with git-filter-repo. The extraction
log stays in history: `git show 43a9a5c:docs/LOG.md`.

The six drawings in `test/fixtures/book-maps.json` are frozen regression
fixtures. They do not track the book. The book tests its current drawings
against the published package. Add small examples here for new cases.

| Map | Why it stays                                                                                    |
| --- | ----------------------------------------------------------------------------------------------- |
| 0-1 | Lines crossing a box, shared routes, line jumps and rejection of a proposal that adds crossings |
| 1-1 | Narrow order gain, bend limit and fallback after a free arrow is dropped                        |
| 2-1 | An arrow ending at a frame and a straight return that preserves eight pairs                     |
| 2-2 | A certified proposal that introduces a crossing at 47 em                                        |
| 2-4 | Repeated numbers, measured widths and a distance gain at equal bend count                       |
| 6-1 | Separation after dropping an order constraint and rejection of a worse rank order               |

`test/fixtures/render-golden.json` freezes 298 rendered outputs from before
the extraction. It is a regression oracle and is never regenerated from this
library.

## Releases

See [RELEASING.md](RELEASING.md).

## Changed critical-file mutation reports

`Changed critical file mutation report` runs **only when started by hand**
(`workflow_dispatch`), within the monthly mutation budget; it never runs on
pull requests or pushes. It mutates the listed files from the same critical
paths as the laptop run above, is report-only, uses both unit suites, keeps
string mutants and adds per-file counts to the job summary. JSON and HTML
reports are available as an artifact for seven days. The incremental file is
kept in the Actions cache between manual runs.

To exercise the workflow manually, use `workflow_dispatch` on the branch to
check, with `files` set to one or more comma-separated tracked critical paths
(for example `src/render/url.ts`). Globs and noncritical paths are rejected.
Review the summary and HTML report even when the non-blocking job is green.
