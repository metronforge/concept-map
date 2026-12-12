## Commit and commands

Measured main `6b3b1c8b78df6cc3e60a5a1e72e85524fec49c03` at natural width on Node 24.22.3 with up to four concurrent batches, one child per case and phase, and a 120 s timeout.

```sh
npm ci && npm run build
measure_placements() { node scripts/research/placement-modes/modes.mjs --dist /tmp/pm-dist "$@"; }
measure_placements --phase prepare
for set in sketch facts random; do
  for engine in dagre elk; do
    for phase in before trace after; do
      until measure_placements --phase "$phase" --engine "$engine" --set "$set"; do
        [ "$?" = 75 ] || exit 1
      done
    done
  done
  measure_placements --phase profile --set "$set"
done
node scripts/research/placement-modes/summary.mjs q1
node scripts/research/placement-modes/summary.mjs q2
node scripts/research/placement-modes/summary.mjs q3
node scripts/research/placement-modes/summary.mjs q4
```

## Q1 table

Solves split completed `placeModel` calls by flow success or exact fallback, with direct state checks counted separately and nested `solveLp` calls shown for comparison.

| Set    | Engine | Solves | Solve s | With extra rows | Flow | Flow s | Exact | Exact s | Direct | Direct s | LP    | LP s    | Timeout IDs |
| ------ | ------ | ------ | ------- | --------------- | ---- | ------ | ----- | ------- | ------ | -------- | ----- | ------- | ----------- |
| sketch | dagre  | 0      | 0.000   | 0               | 0    | 0.000  | 0     | 0.000   | 0      | 0.000    | 0     | 0.000   | —           |
| sketch | elk    | 0      | 0.000   | 0               | 0    | 0.000  | 0     | 0.000   | 0      | 0.000    | 0     | 0.000   | —           |
| facts  | dagre  | 9403   | 112.628 | 0               | 1278 | 0.479  | 8125  | 112.148 | 108    | 6.024    | 12184 | 102.190 | —           |
| facts  | elk    | 4533   | 78.155  | 0               | 1010 | 0.439  | 3523  | 77.716  | 0      | 0.000    | 4828  | 69.503  | —           |
| random | dagre  | 779    | 408.500 | 0               | 95   | 0.724  | 684   | 407.776 | 3      | 0.528    | 1201  | 339.080 | 3, 6        |
| random | elk    | 430    | 290.508 | 0               | 40   | 0.453  | 390   | 290.055 | 4      | 0.881    | 692   | 247.592 | 3, 6        |

## Q2 table

Each LP inherits the reason for its solve, including replays on reduced proof rows, and `other` means a direct source check in `selectionFailure` or `classify` without a flow attempt.

| Set    | Engine | Reason      | LP    | LP s    | Replays | Replay s | Infeasible LPs |
| ------ | ------ | ----------- | ----- | ------- | ------- | -------- | -------------- |
| sketch | dagre  | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | dagre  | infeasible  | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | dagre  | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | dagre  | other       | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | elk    | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | elk    | infeasible  | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | elk    | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| sketch | elk    | other       | 0     | 0.000   | 0       | 0.000    | 0              |
| facts  | dagre  | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| facts  | dagre  | infeasible  | 12076 | 96.284  | 6038    | 0.233    | 12076          |
| facts  | dagre  | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| facts  | dagre  | other       | 108   | 5.906   | 0       | 0.000    | 0              |
| facts  | elk    | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| facts  | elk    | infeasible  | 4828  | 69.503  | 2414    | 0.119    | 4828           |
| facts  | elk    | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| facts  | elk    | other       | 0     | 0.000   | 0       | 0.000    | 0              |
| random | dagre  | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| random | dagre  | infeasible  | 1198  | 338.590 | 599     | 0.371    | 1198           |
| random | dagre  | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| random | dagre  | other       | 3     | 0.489   | 0       | 0.000    | 0              |
| random | elk    | rows        | 0     | 0.000   | 0       | 0.000    | 0              |
| random | elk    | infeasible  | 688   | 246.818 | 344     | 0.276    | 688            |
| random | elk    | uncertified | 0     | 0.000   | 0       | 0.000    | 0              |
| random | elk    | other       | 4     | 0.774   | 0       | 0.000    | 0              |

## Q3 table

| Set    | Slowest timed | Simplex | Rollback or restore | Both   | GC     | Other  | Of which (program) |
| ------ | ------------- | ------- | ------------------- | ------ | ------ | ------ | ------------------ |
| sketch | dagre 0-1     | 0.00%   | 0.00%               | 0.00%  | 9.35%  | 90.65% | 0.98%              |
| facts  | dagre 0-1     | 56.60%  | 30.43%              | 26.96% | 30.14% | 9.78%  | 0.04%              |
| random | dagre 1       | 43.00%  | 3.39%               | 2.36%  | 36.58% | 19.39% | 0.05%              |

## Q4 table

Medians and maxima include timed refusals (R), sums and savings use only pairs that finished both runs, and timeouts (T) have no drawing to compare.

| Set    | Engine | OK/R/T before | OK/R/T after | Timed pairs | Median s | Max s  | New median s | New max s | Paired sum s | New paired sum s | Saved  | Cycles | Identical | Changed (IDs) | Status changes                       |
| ------ | ------ | ------------- | ------------ | ----------- | -------- | ------ | ------------ | --------- | ------------ | ---------------- | ------ | ------ | --------- | ------------- | ------------------------------------ |
| sketch | dagre  | 23/0/0        | 23/0/0       | 23          | 0.830    | 3.351  | 0.737        | 3.640     | 19.985       | 19.375           | 3.05%  | 0      | 23        | 0             | —                                    |
| sketch | elk    | 23/0/0        | 23/0/0       | 23          | 0.889    | 1.623  | 0.551        | 1.441     | 19.837       | 14.559           | 26.61% | 0      | 23        | 0             | —                                    |
| facts  | dagre  | 23/0/0        | 23/0/0       | 23          | 2.257    | 82.651 | 1.180        | 7.398     | 144.874      | 33.126           | 77.13% | 5384   | 23        | 0             | —                                    |
| facts  | elk    | 23/0/0        | 23/0/0       | 23          | 1.639    | 52.619 | 0.930        | 5.457     | 97.651       | 33.487           | 65.71% | 2372   | 22        | 1 (4-5)       | —                                    |
| random | dagre  | 6/2/2         | 6/4/0        | 8           | 3.206    | 96.860 | 1.046        | 60.585    | 206.103      | 31.150           | 84.89% | 1826   | 6         | 0             | 3 timeout→refused, 6 timeout→refused |
| random | elk    | 8/0/2         | 8/2/0        | 8           | 5.798    | 27.540 | 1.455        | 55.949    | 66.082       | 11.806           | 82.13% | 1037   | 8         | 0             | 3 timeout→refused, 6 timeout→refused |

## Recommendation

**route, with author review** — Across 46 facts layouts, time fell 72.53% from 242.53 s to 66.61 s, with 45 byte-identical drawings and one change on ELK map 4-5.

## Known gaps

- Completed calls only up to each trace timeout, with trace overhead excluded from Q4
- One whole-process CPU profile per set on the slowest timed baseline, with “Both” included in each stack share and only explicit V8 GC samples counted as GC
- Preferred pins alone use the sketch stage outside `placeModel`
- A positive cycle can name different constraints for relaxation even when its proof checks against the original rows
- A single timing pair per case, with no claim of identical routing or general speedup

## Raw data location

`.cache/placement-modes/` holds case JSON, call traces and CPU profiles, with disposable builds under the fresh external `--dist` directory.
