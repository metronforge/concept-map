# Final comparison: dagre, natural

Every certified proposal in this run is listed, including selected controls.
The 30 earlier route rejections remain in the original catalogue.
Arrows in numeric cells mean existing final drawing → joint proposal.
Distance is the selection record’s translated pin-distance sum, rounded to
two decimals; selection uses unrounded values. Raw/refined crossing pairs
keep both safety views. The other width is a comparison control, not a
rerun with only one policy changed.

| Map                               | Decision    | Decisive measures              | Raw/refined crossings | Within-rank / rank | Bends   | Pin distance      | Other-width decision |
| --------------------------------- | ----------- | ------------------------------ | --------------------- | ------------------ | ------- | ----------------- | -------------------- |
| [1-1](../../dagre/natural/1-1.md) | bend-limit  | bends                          | 0/0 → 0/0             | 4/31 → 4/32        | 8 → 10  | 2456.47 → 1159.04 | improvement          |
| [1-2](../../dagre/natural/1-2.md) | bend-limit  | bends                          | 0/0 → 0/0             | 0/53 → 4/53        | 2 → 8   | 4286.34 → 3474.30 | improvement          |
| [2-1](../../dagre/natural/2-1.md) | regression  | rawCrossings, refinedCrossings | 0/0 → 1/1             | 8/68 → 8/68        | 9 → 23  | 2956.81 → 2904.59 | improvement          |
| [2-2](../../dagre/natural/2-2.md) | regression  | rawCrossings, refinedCrossings | 0/0 → 1/1             | 0/52 → 0/52        | 6 → 8   | 1212.25 → 689.22  | regression           |
| [2-3](../../dagre/natural/2-3.md) | bend-limit  | bends                          | 1/1 → 1/1             | 1/74 → 2/74        | 11 → 18 | 2509.14 → 2121.17 | improvement          |
| 2-4                               | improvement | pinDistance                    | 0/0 → 0/0             | 1/54 → 1/54        | 6 → 6   | 726.16 → 693.07   | improvement          |
| [2-5](../../dagre/natural/2-5.md) | bend-limit  | bends                          | 0/0 → 0/0             | 0/43 → 0/45        | 4 → 8   | 467.37 → 424.95   | improvement          |
| [2-6](../../dagre/natural/2-6.md) | regression  | rawCrossings, refinedCrossings | 0/0 → 1/1             | 4/85 → 4/87        | 12 → 26 | 2956.65 → 1498.55 | improvement          |
| [3-2](../../dagre/natural/3-2.md) | bend-limit  | bends                          | 0/0 → 0/0             | 2/42 → 5/43        | 4 → 10  | 2862.76 → 1086.05 | improvement          |
| [3-3](../../dagre/natural/3-3.md) | regression  | rank                           | 0/0 → 0/0             | 6/68 → 6/58        | 2 → 6   | 1906.70 → 2158.29 | improvement          |
| [4-2](../../dagre/natural/4-2.md) | bend-limit  | bends                          | 0/0 → 0/0             | 2/26 → 2/27        | 6 → 12  | 1199.02 → 1153.64 | improvement          |
| [4-3](../../dagre/natural/4-3.md) | bend-limit  | bends                          | 0/0 → 0/0             | 4/68 → 4/69        | 10 → 16 | 1556.01 → 1544.38 | improvement          |
| [4-5](../../dagre/natural/4-5.md) | bend-limit  | bends                          | 0/0 → 0/0             | 5/75 → 7/75        | 4 → 16  | 5708.27 → 3608.93 | improvement          |
| [5-1](../../dagre/natural/5-1.md) | bend-limit  | bends                          | 0/0 → 0/0             | 2/58 → 7/70        | 4 → 14  | 5680.91 → 4629.39 | improvement          |
| [6-1](../../dagre/natural/6-1.md) | bend-limit  | bends                          | 0/0 → 0/0             | 6/63 → 6/65        | 7 → 11  | 1544.80 → 1163.32 | improvement          |
| [6-2](../../dagre/natural/6-2.md) | regression  | rank                           | 0/0 → 0/0             | 6/60 → 6/52        | 2 → 4   | 1020.35 → 1113.61 | improvement          |

Selected cases without a case link have structural fields in
[the original controls](../../dagre/natural/controls.json).
