# Can dropped relations certify order regression?

This is the first certificate mapping, covering the order transition on all
92 map × engine × width cases. It changes no layout. Other proposed
certificates are not evaluated here; this is not completion of the mapping
stage and does not authorize moving an acceptance guard into the solver.

## Two different claims

**Explanation:** each pair that matched the sketch in the existing drawing
but no longer matches in the joint placement has a dropped order relation,
with a positive cycle checked before recovery. This agrees on every lost
pair in the corpus, including all seven terminal order regressions. The
per-case reports name the lost pairs and the cycles for every dropped
relation, including same-rank equalities. No lost pair lacks a direct
dropped-order record.

That cycle proves the relations in that recovery round cannot all hold
together. It does not prove that this particular pair must be reversed in
every feasible solution: recovery may drop several sketch relations from
one cycle. It also does not prove a loss compared with the existing drawing.

**Candidate acceptance rule:** reject for order regression whenever any
order relation was dropped. This tests whether the proposed explanation
alone can serve as the automaton guard. It disagrees in 39 of the 62 cases
that reach comparison. These are false positives: drops exist, but neither
order count decreases. The remaining 23 comparisons agree, including all
seven order regressions. There is no observed false negative. This is a
failure of that stronger decision rule, not of the explanation claim above.

| Engine | Width   | Rows | Agrees | Disagrees | Not expressible | Terminal order regressions with drops |
| ------ | ------- | ---: | -----: | --------: | --------------: | ------------------------------------: |
| ELK    | natural |   23 |      9 |         6 |               8 |                                   4/4 |
| ELK    | 39 em   |   23 |      6 |         9 |               8 |                                   1/1 |
| dagre  | natural |   23 |      5 |        11 |               7 |                                   2/2 |
| dagre  | 39 em   |   23 |      3 |        13 |               7 |                                   0/0 |
| Total  |         |   92 |     23 |        39 |              30 |                                   7/7 |

The 30 not-expressible rows terminate at crossing safety before comparison.
An order certificate cannot explain that earlier transition. Their latent
order counts are still measured: two would lose order, giving nine latent
order regressions across all 92 cases. They do not add terminal order losses.

## Why the distinction matters

For ELK map 1-3, the same 14 dropped order relations accompany a natural-size
rank loss of 48 → 46 and a narrow-size rank gain of 44 → 46. Natural size
rejects for order; narrow size selects joint. The joint coordinates are
compared with a different existing drawing at each width. A certificate
that does not include that baseline cannot distinguish these outcomes.

ELK map 2-2 drops six order relations but ties both counts at natural size;
it reaches the bend ceiling instead. ELK map 4-6 drops eight and improves
rank order 35 → 37, so it selects joint. A lost pair is not a count loss:
gained pairs can offset it within the same measure. Rank gains cannot offset
a within-rank loss because the guard preserves both counts separately.

## Reports and reproduction

- [ELK, natural](elk-natural.md)
- [ELK, 39 em](elk-39.md)
- [dagre, natural](dagre-natural.md)
- [dagre, 39 em](dagre-39.md)
- [Machine-readable counts](summary.json)

Each table links a separate map report containing pair losses and checked
cycle diagnostics. All files have fewer than 500 lines. Generate a fresh
run outside recorded evidence:

```sh
npm run build
node scripts/sketches/map-order-certificates.mjs /tmp/sketch-order-certificates
```

The script uses the existing width-aware drawing and its saved natural
engine start. It computes a fresh joint placement, records every dropped
relation through the production callback, and enumerates matching pin pairs
from source centres and box geometry independently of drop metadata.
`restoreConflicts` calls the independent `checkRelations` before emitting a
cycle. The callback strips axis prefixes, so the saved cycle names are
diagnostics, not standalone serialized solver claims. The script asserts
that each cycle contains its dropped relation.

The script then runs production selection. For all 92 rows it checks the
existing pair counts against production, and for the 62 surviving proposals
it also checks the joint pair counts. It asserts that the terminal outcome
matches the previously recorded automaton row. It does not treat the fallback
returned after a safety rejection as the joint placement. The measurement
uses deterministic server fonts and the comparison's existing omission of
the frame-endpoint arrow on map 2-1; it is not browser visual evidence.

## Decisions taken and next work

Keep dropped cycles as explanations. Do not substitute their presence for
the order-count guard. The solver already has coordinates from which both
order counts can be computed without routing, but moving that comparison
requires preserving the existing baseline and the earlier safety precedence;
this report does not implement or certify that change.

The contradiction-rejection edge remains unobserved in this corpus: all
92 placements survive recovery. The subsequent [dual-bound mapping](../dual-certificates/README.md)
and [straight-arrow mapping](../straight-certificates/README.md) are now
complete. The [combined conclusions](../README.md#certificate-conclusions-and-stopping-decision)
record why their proposed acceptance implications also fail and why research
stops before moving guards. Crossings still require routed checks. Layout,
public contracts, downloads and production execution paths are unchanged;
no drawing changes or screenshots result.
