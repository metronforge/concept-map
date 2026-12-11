# Layout time before and after stated relations moved to the placement state

Baseline for the time criterion of ADR 0034. Median of three runs per map,
whole `layout()` call, on a two-core cloud machine; other work was stopped.
"Before" is `92626df` (the branch before unification), "after" is `68db101`.
Times are milliseconds. Raw per-map output stays outside the repository.

| Engine | Maps                         | Total before | Total after | Median before | Median after |
| ------ | ---------------------------- | -----------: | ----------: | ------------: | -----------: |
| Dagre  | 26 book maps, no hints       |          331 |         317 |           9.0 |          9.5 |
| Dagre  | 26 book maps, preferred pins |       18,141 |      18,345 |           539 |          578 |
| Dagre  | 12 examples                  |          645 |         247 |           6.7 |          9.0 |
| ELK    | 26 book maps, no hints       |          570 |         607 |          18.6 |         19.7 |
| ELK    | 26 book maps, preferred pins |       15,923 |      17,714 |           498 |          519 |
| ELK    | 12 examples                  |        1,216 |         313 |          13.8 |         15.8 |

- The relations example, the only example with stated relations, went from
  555 to 140 ms with Dagre and from 1,041 to 132 ms with ELK.
- The sketch maps (preferred pins) do not use the changed code; their
  differences of up to about 10 % in either direction are machine noise.
- No map changed between placed and refused.

Reproduce in each checkout:

```sh
npm run build
node docs/evidence/unification/timing.mjs "$PWD" > .cache/timing.json
```
