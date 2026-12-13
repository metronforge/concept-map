## Commit and commands

Measured `af3522d87ef8662d6f8660ed7e4bf82b21520e11` on Linux with Node 24.22.3, one child at a time with a 120 s timeout.

```sh
npm ci && npm run build && node scripts/research/rescue-budget/rescue.mjs
node scripts/research/rescue-budget/summary.mjs calls
node scripts/research/rescue-budget/summary.mjs budget
node scripts/research/rescue-budget/summary.mjs product
node scripts/research/rescue-budget/summary.mjs candidate
```

## Calls table

Each engine ran 11 examples and 23 book maps as authored at natural width and 39 em, plus 40 random 100-node maps at natural width.

| Set     | Engine | Layouts | Timeouts | Layouts calling routeSides | Calls | Success | Exhausted | No pairs |
| ------- | ------ | ------- | -------- | -------------------------- | ----- | ------- | --------- | -------- |
| product | dagre  | 68      | 0        | 0                          | 0     | 0       | 0         | 0        |
| product | elk    | 68      | 0        | 0                          | 0     | 0       | 0         | 0        |
| random  | dagre  | 40      | 0        | 14                         | 14    | 6       | 8         | 0        |
| random  | elk    | 40      | 0        | 13                         | 13    | 2       | 11        | 0        |

## Budget table

Times include refusals and use one run at 16 attempts, keeping the time through success or attempt N (whichever came first) plus the time after `routeSides` returned.

| N   | Set     | Engine | Rescued calls | Refused layouts | Median s | Max s   |
| --- | ------- | ------ | ------------- | --------------- | -------- | ------- |
| 1   | product | dagre  | 0             | 2               | 0.0037   | 0.1044  |
| 1   | product | elk    | 0             | 2               | 0.0039   | 0.1926  |
| 1   | random  | dagre  | 4             | 10              | 0.2727   | 1.1694  |
| 1   | random  | elk    | 1             | 12              | 0.5642   | 2.0146  |
| 2   | product | dagre  | 0             | 2               | 0.0037   | 0.1044  |
| 2   | product | elk    | 0             | 2               | 0.0039   | 0.1926  |
| 2   | random  | dagre  | 4             | 10              | 0.2727   | 1.5828  |
| 2   | random  | elk    | 1             | 12              | 0.5642   | 2.9062  |
| 4   | product | dagre  | 0             | 2               | 0.0037   | 0.1044  |
| 4   | product | elk    | 0             | 2               | 0.0039   | 0.1926  |
| 4   | random  | dagre  | 4             | 10              | 0.2727   | 2.4427  |
| 4   | random  | elk    | 2             | 11              | 0.5642   | 4.7002  |
| 8   | product | dagre  | 0             | 2               | 0.0037   | 0.1044  |
| 8   | product | elk    | 0             | 2               | 0.0039   | 0.1926  |
| 8   | random  | dagre  | 5             | 9               | 0.2727   | 3.8164  |
| 8   | random  | elk    | 2             | 11              | 0.5642   | 8.0422  |
| 16  | product | dagre  | 0             | 2               | 0.0037   | 0.1044  |
| 16  | product | elk    | 0             | 2               | 0.0039   | 0.1926  |
| 16  | random  | dagre  | 6             | 8               | 0.2727   | 6.9167  |
| 16  | random  | elk    | 2             | 11              | 0.5642   | 14.9427 |

## Product rescues

None of the 136 product layouts called `routeSides`, and the 23 books and three framework examples already supply geometry.

| Map | Engine | Width | Success index |
| --- | ------ | ----- | ------------- |

## Candidate

With no product rescues to preserve, **N = 9** is the smallest candidate that retains at least 95% of random rescues (8 of 8, compared with 7 at N = 8), and 16 is the smallest listed budget that qualifies.

## Known gaps

- Book 2-1 fails reference validation before routing in all four layouts (`timeout_outer` targets the frame `outer`)
- Seed 39 has two required hints because the original generator skips a self-pair
- Estimates keep the observed work after a call even if a lower limit would turn success into refusal

## Raw data location

`.cache/rescue-budget/layouts.jsonl`
