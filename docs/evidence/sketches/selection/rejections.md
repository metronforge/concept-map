# Joint proposals that were not selected

| Engine | Width   | Joint selections | bend-limit | no-improvement | regression | route rejected |
| ------ | ------- | ---------------: | ---------: | -------------: | ---------: | -------------: |
| elk    | natural |             2/23 |          5 |              4 |          4 |              8 |
| elk    | 39      |            13/23 |          0 |              1 |          1 |              8 |
| dagre  | natural |             1/23 |         10 |              0 |          5 |              7 |
| dagre  | 39      |            15/23 |          0 |              0 |          1 |              7 |

| Engine | Width   | Map | Reason         | Decisive checks (before → proposal)            |
| ------ | ------- | --- | -------------- | ---------------------------------------------- |
| elk    | natural | 0-1 | route rejected | raw crossings: 0 → 3                           |
| elk    | natural | 1-1 | bend-limit     | bends: 8 → 14                                  |
| elk    | natural | 1-3 | regression     | rank: 48 → 46                                  |
| elk    | natural | 2-1 | route rejected | raw crossings: 0 → 4                           |
| elk    | natural | 2-2 | bend-limit     | bends: 8 → 10                                  |
| elk    | natural | 2-3 | route rejected | raw crossings: 0 → 6                           |
| elk    | natural | 2-4 | no-improvement | pinDistance: 2615.24 → 2758.63; bends: 6 → 16  |
| elk    | natural | 2-5 | bend-limit     | bends: 6 → 8                                   |
| elk    | natural | 2-6 | bend-limit     | bends: 16 → 22                                 |
| elk    | natural | 3-1 | route rejected | raw crossings: 0 → 2                           |
| elk    | natural | 3-2 | bend-limit     | bends: 4 → 6                                   |
| elk    | natural | 3-3 | route rejected | raw crossings: 0 → 1                           |
| elk    | natural | 4-1 | route rejected | raw crossings: 0 → 3                           |
| elk    | natural | 4-2 | route rejected | raw crossings: 0 → 2                           |
| elk    | natural | 4-3 | no-improvement | pinDistance: 2938.59 → 3166.82; bends: 16 → 22 |
| elk    | natural | 4-4 | route rejected | raw crossings: 0 → 3                           |
| elk    | natural | 4-5 | regression     | withinRank: 5 → 3                              |
| elk    | natural | 5-1 | regression     | withinRank: 7 → 4                              |
| elk    | natural | 5-2 | no-improvement | pinDistance: 1380.34 → 1380.34; bends: 8 → 10  |
| elk    | natural | 6-1 | regression     | withinRank: 6 → 4; rank: 67 → 65               |
| elk    | natural | 6-2 | no-improvement | pinDistance: 484.74 → 927.17; bends: 2 → 4     |
| elk    | 39      | 0-1 | route rejected | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| elk    | 39      | 2-1 | route rejected | raw crossings: 0 → 4; refined crossings: 0 → 4 |
| elk    | 39      | 2-3 | route rejected | raw crossings: 0 → 6; refined crossings: 0 → 6 |
| elk    | 39      | 3-1 | route rejected | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| elk    | 39      | 3-3 | route rejected | raw crossings: 0 → 1; refined crossings: 0 → 1 |
| elk    | 39      | 4-1 | route rejected | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| elk    | 39      | 4-2 | route rejected | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| elk    | 39      | 4-3 | no-improvement | pinDistance: 2948.6 → 3166.82; bends: 16 → 22  |
| elk    | 39      | 4-4 | route rejected | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| elk    | 39      | 4-5 | regression     | withinRank: 4 → 3                              |
| dagre  | natural | 0-1 | route rejected | raw crossings: 2 → 8                           |
| dagre  | natural | 1-1 | bend-limit     | bends: 8 → 10                                  |
| dagre  | natural | 1-2 | bend-limit     | bends: 2 → 8                                   |
| dagre  | natural | 1-3 | route rejected | raw crossings: 0 → 2                           |
| dagre  | natural | 2-1 | regression     | rawCrossings: 0 → 1; refinedCrossings: 0 → 1   |
| dagre  | natural | 2-2 | regression     | rawCrossings: 0 → 1; refinedCrossings: 0 → 1   |
| dagre  | natural | 2-3 | bend-limit     | bends: 11 → 18                                 |
| dagre  | natural | 2-5 | bend-limit     | bends: 4 → 8                                   |
| dagre  | natural | 2-6 | regression     | rawCrossings: 0 → 1; refinedCrossings: 0 → 1   |
| dagre  | natural | 3-1 | route rejected | raw crossings: 0 → 2                           |
| dagre  | natural | 3-2 | bend-limit     | bends: 4 → 10                                  |
| dagre  | natural | 3-3 | regression     | rank: 68 → 58                                  |
| dagre  | natural | 4-1 | route rejected | raw crossings: 0 → 1                           |
| dagre  | natural | 4-2 | bend-limit     | bends: 6 → 12                                  |
| dagre  | natural | 4-3 | bend-limit     | bends: 10 → 16                                 |
| dagre  | natural | 4-4 | route rejected | raw crossings: 2 → 5                           |
| dagre  | natural | 4-5 | bend-limit     | bends: 4 → 16                                  |
| dagre  | natural | 4-6 | route rejected | raw crossings: 2 → 5                           |
| dagre  | natural | 5-1 | bend-limit     | bends: 4 → 14                                  |
| dagre  | natural | 5-2 | route rejected | raw crossings: 0 → 1                           |
| dagre  | natural | 6-1 | bend-limit     | bends: 7 → 11                                  |
| dagre  | natural | 6-2 | regression     | rank: 60 → 52                                  |
| dagre  | 39      | 0-1 | route rejected | raw crossings: 2 → 8; refined crossings: 2 → 8 |
| dagre  | 39      | 1-3 | route rejected | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| dagre  | 39      | 2-2 | regression     | rawCrossings: 0 → 1; refinedCrossings: 0 → 1   |
| dagre  | 39      | 3-1 | route rejected | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| dagre  | 39      | 4-1 | route rejected | raw crossings: 0 → 1; refined crossings: 0 → 1 |
| dagre  | 39      | 4-4 | route rejected | raw crossings: 2 → 5; refined crossings: 2 → 5 |
| dagre  | 39      | 4-6 | route rejected | raw crossings: 2 → 5; refined crossings: 2 → 5 |
| dagre  | 39      | 5-2 | route rejected | raw crossings: 0 → 1; refined crossings: 0 → 1 |
