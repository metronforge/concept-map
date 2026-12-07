# Integer-grid placement acceptance

Measured on 7 December 2026 at `6555bff8`, after integer-lattice rounding and
checked grid contradictions were added. The earlier
[grid-search report](../insertion-and-grid.md) is unchanged.

The reproducible sweep uses three nodes, labelled Alpha, Beta and Middle
node, no edges, direction down, a required pin of Beta at `(700, 40)` and a
required x-axis `between k/n` hint for Middle node between Alpha and Beta.
It covers every reduced ratio with `0 < k < n <= 64`: 1,259 maps per engine.
This is the fixture family of the three sparse-grid counterexamples, not a
replay of the private raw-data script used for the earlier report.

| Engine | Maps | Placed | Undecided | Grid contradiction | Engine-order conflict | Invalid accepted drawing |
| ------ | ---: | -----: | --------: | -----------------: | --------------------: | -----------------------: |
| dagre  | 1259 |   1229 |         0 |                  0 |                    30 |                        0 |
| ELK    | 1259 |   1235 |         0 |                  0 |                    24 |                        0 |

Each successful `layout(source, engine, { strict: true })` result passes the
independent `check()` with zero hard defects and both required hints holding.
The three named regressions (dagre 13/50 and 20/61, ELK 20/61) all place.

All remaining refusals are `branch` results for `1/n`, with `n >= 33`.
They are engine-order conflicts, not proof of impossible source equalities
and not an exhausted grid search. Each engine's JSON file lists the exact
ratios and diagnostic. These conflicts remain separate work; the test permits
only the listed ratios and status, and allows them to become placed later.
It rejects any new refusal, including an unsupported claim of grid
contradiction for these fixtures.

## Files and reproduction

- `dagre.json` and `elk.json`: counts and each refused map's diagnostic.
- `test/unit/layout/between-grid.slow.test.ts`: the exhaustive regression.
  Each test targets the missing denominator-above-six partition recorded in
  the earlier report. Removing lattice rounding produces undecided refusals.

From the repository root, using one test worker:

```sh
npm run build
npm run size
npx vitest related test/unit/layout/between-grid.slow.test.ts --run --config vitest.slow.config.ts --maxWorkers=1 --disableConsoleIntercept
```

The tests print the placed and branch counts plus each refused ratio, status
and diagnostic, independently check every accepted drawing and reject every
undecided result. They belong to the slow
suite because they run 2,518 complete layouts. The fast suite's time budget,
checker bands, bundle limits and existing evidence are unchanged.
