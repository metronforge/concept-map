# Hand-drawn book reports

Each JSON file contains the complete quality report for the map named by its
file, under the original map key. The files cover:

- Chapter 0: [0-1](0-1.json)
- Chapter 1: [1-1](1-1.json), [1-2](1-2.json), [1-3](1-3.json)
- Chapter 2: [2-1](2-1.json), [2-2](2-2.json), [2-3](2-3.json),
  [2-4](2-4.json), [2-5](2-5.json), [2-6](2-6.json)
- Chapter 3: [3-1](3-1.json), [3-2](3-2.json), [3-3](3-3.json)
- Chapter 4: [4-1](4-1.json), [4-2](4-2.json), [4-3](4-3.json),
  [4-4](4-4.json), [4-5](4-5.json), [4-6](4-6.json)
- Chapter 5: [5-1](5-1.json), [5-2](5-2.json)
- Chapter 6: [6-1](6-1.json), [6-2](6-2.json)

Reproduce them with `npm run build && node scripts/quality-baseline.mjs` from
the repository root. See the [parent README](../README.md) for the summary
table and the meaning of each measure.

Node visit badges are checked against other nodes; their attachment to their
own node is permitted. This adds one tight contact in 6-1: `node:api` with
`node-step:2:network-resources-reset`, gap 0 em. No hard count changes.

Node visit badges also meet edge badges only when both can be visible in the
same scenario. Whole-map mode shows badges on visited edges even when step
mode hides them. This adds three tight contacts in 0-1, each at gap 0.248 em:
`node-step:0:you-start-the-runner`, `node-step:1:you-start-the-runner` and
`node-step:2:you-start-the-runner`, each with `step:cli_config`. No hard count
changes; all other reports stay unchanged in this update.
