# Epic154 campaign accounting through E1 handoff

The existing combined campaign reported **61 of 80 substantive PDCA passes consumed and 19 remaining**. This evidence commit uses zero substantive passes. Waiting for CI or author acceptance, ordinary publication, and metadata work are excluded. Normalized work units and elapsed time are separate.

| Handoff | Recorded work | Added | Cumulative | Remaining |
| --- | --- | ---: | ---: | ---: |
| Performance and correctness factory | Coordination 2; E0 implementation 3; policy review 2; lattice integration/review 2; independent E0 review 3; comparison and verifier work 5; benchmarking 6 | 23 | 23 | 57 |
| Corrective execution | E0 integration 1; independent C0 1; measurement 2; residual relevel 1; arithmetic debit implementation and measurement 3; independent review 1 | 9 | 32 | 48 |
| E1 integration and ABS comparison | E1 implementation 8; independent E1 reviews 4 + 1; production measurement 1; residual relevel 1; #351 synchronization 2 + independent review 1; comparative ABS experiments 6; #353 correction and measurement 4 + independent review 1 | 29 | 61 | 19 |

Evidence anchors: [#348](https://github.com/metronforge/concept-map/pull/348), [#349](https://github.com/metronforge/concept-map/pull/349), [#350](https://github.com/metronforge/concept-map/pull/350), [#351](https://github.com/metronforge/concept-map/pull/351), [#352](https://github.com/metronforge/concept-map/pull/352), [#353](https://github.com/metronforge/concept-map/pull/353), and [ABS archive](experiment.tar.gz).

These grouped counts come from recorded handoffs. A complete timestamped, independently attestable row for every historical pass was not preserved. The arithmetic of the balance is reproducible from the table. Independent verification of every historical pass requires that finer-grained provenance.
