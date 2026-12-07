# Remaining between refusals

Follow-up to the [integer-grid baseline](../README.md), measured on
`a2143a697496e5b3c5383089104841391f188ba6` plus this change. The historical
engine JSON files remain unchanged.

## Feasibility, independently of the solver

Every one of the 30 dagre and 24 ELK refusals has a placement. All are `1/n`
with `33 <= n <= 63`. A constructive witness also covers `n = 64`:

| Node | Centre x         | Centre y | Width | Height |
| ---- | ---------------- | -------- | ----- | ------ |
| b    | 700              | 40       | 60    | 36     |
| a    | 700 + 128n       | 40       | 60    | 36     |
| m    | 700 + 128(n - 1) | 40       | 101   | 36     |

These are the measured sizes of the sweep's labels. Direct substitution gives
`n * centre(m) = (n - 1) * centre(a) + centre(b)`. The pin holds on both axes.
All leading edges are positive multiples of 1/64. Boxes have horizontal order
`b, m, a`, and their smallest facing gap is 47.5 drawing units. The witness
therefore works even if nonnegative coordinates are required. Its construction
uses no placement solver, projection, lattice routine or row compiler.

The origin is anchored in the stated model, but that model does not add a
lower-bound row from the origin to every box. Earlier alignment stages have
such bounds; neither possibility makes this family impossible. More directly,
the hints prescribe neither left-to-right order nor equal vertical positions.
The hypothesis that Alpha must move far left assumes an engine order that the
source does not require. A source contradiction would be false.

`stated-source-grid.test.ts` checks the witnesses with exact integer arithmetic,
pins, grid membership and independent rectangle separation for every denominator
33 through 64. Separately, all 54 historical refusals were given these hand
placements and passed `check()` with zero hard defects and both required hints
holding. `feasibility.json` records each checked denominator by engine.

## Why the retries missed them

For dagre `1/33`, the checked source point has leading x coordinates
`a = 13/64`, `m = 0`, `b = 670`. Its centres satisfy the between hint, but the
wider middle box starts before Alpha. Reading separation order from leading
edges gives `m, a, b`. That order cannot satisfy both non-overlap and the
between hint. The existing source-order retry ran the vertical axis first,
leaving horizontal separation no other axis to defer to.

The initial horizontal-first attempt has a second obstacle: keeping Alpha at
its engine leading edge of 16 and Beta pinned at centre 700 puts the middle
centre at `724/11`. That value is off the output grid. The solver found a
checked source grid point after removing engine anchors, but discarded it
because the branch conflict came from grid equalities. Reversing the retry's
axis order alone therefore rescued no maps.

The fix retains that source point for required hints and tries the source
retry with the axes reversed when its first axis order fails. Horizontal
separation can then defer to vertical separation. This uses the existing exact
solver and checked placement path; no new status or certificate format is
needed. Unsuccessful extra retries retain the original failure.

## Measured outcome

| Engine | Baseline placed | Current placed | Current refusals | Invalid drawings |
| ------ | --------------- | -------------- | ---------------- | ---------------- |
| dagre  | 1229 / 1259     | 1259 / 1259    | 0                | 0                |
| ELK    | 1235 / 1259     | 1259 / 1259    | 0                | 0                |

The exhaustive test ran once after the fix: two tests passed in 20.08 seconds
on one worker. All 852 related fast tests passed across 81 files. All bundle
budgets pass; the stated-relations entry grew from 39,837 to 39,903 gzip bytes,
within its unchanged 39,935-byte limit.

## Preservation

Earlier successful attempts still return first. The new grid and axis retries
apply only when all accepted hints and same-rank groups are required. Preferred
attempts keep their old behavior, including a grid conflict that drops a
preference without moving its endpoints. An unrestricted retry initially
violated that existing regression; the required-only policy fixes the cause.

A targeted replay of all `1/n`, `33 <= n <= 64`, compared complete resolved
maps before and after: the 2 previously placed dagre maps and 8 ELK maps were
identical, and all 54 refusals became valid placements. Existing example
placements do not enter the new fallback; no before/after pictures are needed.

## Files and reproduction

- `feasibility.json`: every historical refusal and its constructive witness
  result, grouped by engine.
- `dagre.json` and `elk.json`: current exhaustive sweep counts.
- `test/unit/relations/stated-source-grid.test.ts`: the independent witness,
  conditional-grid source point and two-axis retry regressions. Each names the
  missing partition in the integer-grid research.
- `test/unit/layout/between-grid.slow.test.ts`: all 1,259 reduced ratios per
  engine, now requiring every map to place and pass the independent checker.

From the repository root, with one worker:

```sh
npm run build
npm run size
npx vitest related test/unit/relations/stated-source-grid.test.ts --run --maxWorkers=1
npx vitest related test/unit/layout/between-grid.slow.test.ts --run --config vitest.slow.config.ts --maxWorkers=1 --disableConsoleIntercept
```

The sweep prints the counts recorded in the engine JSON files. Light-mode
validation also runs types, changed-file lint and formatting, contracts,
dependencies and related fast tests. Sketch scorers, the full verification
suite and browser tests are left to CI under the loop's light-mode instruction.
