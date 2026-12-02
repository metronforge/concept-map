# Dual mapping: dagre, natural

Costs are weighted grid ticks. The numerical predicate is dual ≥ existing objective cost. Agreement with a terminal is empirical, not an acceptance certificate; proof status is not expressible for every row. Safety rejections precede comparison.

| Map and report                | Terminal            |    Dual |      Existing cost | Predict no improvement | Predicate mapping |
| ----------------------------- | ------------------- | ------: | -----------------: | ---------------------- | ----------------- |
| [0-1](dagre/0-1-natural.json) | safety crossing     | 2031401 |          2343299.2 | false                  | not expressible   |
| [1-1](dagre/1-1-natural.json) | bend limit          |  931906 |          1093907.2 | false                  | agrees            |
| [1-2](dagre/1-2-natural.json) | bend limit          |  659840 |           755302.4 | false                  | agrees            |
| [1-3](dagre/1-3-natural.json) | safety crossing     |  492118 |  605932.2880000001 | false                  | not expressible   |
| [2-1](dagre/2-1-natural.json) | crossing regression |  819873 |  855436.8000000004 | false                  | agrees            |
| [2-2](dagre/2-2-natural.json) | crossing regression |  419255 |  594766.4000000003 | false                  | agrees            |
| [2-3](dagre/2-3-natural.json) | bend limit          |  728017 |         858983.136 | false                  | agrees            |
| [2-4](dagre/2-4-natural.json) | joint selected      |  441144 |         479719.712 | false                  | agrees            |
| [2-5](dagre/2-5-natural.json) | bend limit          |  356634 |  374489.6000000001 | false                  | agrees            |
| [2-6](dagre/2-6-natural.json) | crossing regression |  976116 | 1145855.9279999998 | false                  | agrees            |
| [3-1](dagre/3-1-natural.json) | safety crossing     |  418356 |  869702.4000000001 | false                  | not expressible   |
| [3-2](dagre/3-2-natural.json) | bend limit          |  460380 |             515892 | false                  | agrees            |
| [3-3](dagre/3-3-natural.json) | order regression    |  308117 |             284950 | true                   | disagrees         |
| [4-1](dagre/4-1-natural.json) | safety crossing     |  536040 |          512005.28 | true                   | not expressible   |
| [4-2](dagre/4-2-natural.json) | bend limit          |  395740 |  427334.3999999999 | false                  | agrees            |
| [4-3](dagre/4-3-natural.json) | bend limit          |  676192 |             690720 | false                  | agrees            |
| [4-4](dagre/4-4-natural.json) | safety crossing     |  971260 | 1120259.3599999999 | false                  | not expressible   |
| [4-5](dagre/4-5-natural.json) | bend limit          |  682388 |  874572.7999999999 | false                  | agrees            |
| [4-6](dagre/4-6-natural.json) | safety crossing     |  770544 |  777835.5199999997 | false                  | not expressible   |
| [5-1](dagre/5-1-natural.json) | bend limit          |  848791 |  941704.0639999999 | false                  | agrees            |
| [5-2](dagre/5-2-natural.json) | safety crossing     |  638624 |  674774.3999999998 | false                  | not expressible   |
| [6-1](dagre/6-1-natural.json) | bend limit          |  684800 |  753299.1999999998 | false                  | agrees            |
| [6-2](dagre/6-2-natural.json) | order regression    |  216640 |             207148 | true                   | disagrees         |
