# Candidate patterns and counterexamples

The catalogue has 92 cases: 30 routing rejections, 31 later comparison losses, and 31 selected controls. Counts below are associations, not causal explanations or permission to change routing.

| Candidate feature                    | Routing rejections (/30) | Later losses (/31) | Selected controls (/31) |
| ------------------------------------ | ------------------------ | ------------------ | ----------------------- |
| Paths cross before spacing           | 24                       | 2                  | 2                       |
| Spacing increases crossing count     | 22                       | 3                  | 1                       |
| Opposite demands in a shared channel | 22                       | 5                  | 3                       |
| No shared channel                    | 6                        | 16                 | 14                      |
| At least one return/free arrow       | 20                       | 21                 | 19                      |
| At least one labelled arrow          | 30                       | 31                 | 31                      |
| At least one endpoint lane change    | 24                       | 24                 | 24                      |
| A box has fan-in or fan-out          | 30                       | 31                 | 31                      |

## Paths cross before spacing

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-1, elk/natural/4-1, elk/natural/4-2, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-1, elk/39/4-1, elk/39/4-2, elk/39/4-4, dagre/natural/0-1, dagre/natural/3-1, dagre/natural/4-4, dagre/natural/4-6, dagre/natural/5-2, dagre/39/0-1, dagre/39/3-1, dagre/39/4-4, dagre/39/4-6, dagre/39/5-2.

Routing exceptions: elk/natural/3-3, elk/39/3-3, dagre/natural/1-3, dagre/natural/4-1, dagre/39/1-3, dagre/39/4-1.

Selected counterexamples: dagre/39/2-1, dagre/39/2-3.

## Spacing increases crossing count

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-3, elk/natural/4-1, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-3, elk/39/4-1, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/39/0-1, dagre/39/1-3, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6.

Routing exceptions: elk/natural/3-1, elk/natural/4-2, elk/39/3-1, elk/39/4-2, dagre/natural/3-1, dagre/natural/5-2, dagre/39/3-1, dagre/39/5-2.

Selected counterexamples: dagre/39/2-6.

## Opposite demands in a shared channel

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-3, elk/natural/4-1, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-3, elk/39/4-1, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/39/0-1, dagre/39/1-3, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6.

Routing exceptions: elk/natural/3-1, elk/natural/4-2, elk/39/3-1, elk/39/4-2, dagre/natural/3-1, dagre/natural/5-2, dagre/39/3-1, dagre/39/5-2.

Selected counterexamples: elk/39/2-6, dagre/39/1-2, dagre/39/2-6.

## No shared channel

Routing cases covered: elk/natural/3-1, elk/natural/4-2, elk/39/3-1, elk/39/4-2, dagre/natural/3-1, dagre/39/3-1.

Routing exceptions: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-3, elk/natural/4-1, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-3, elk/39/4-1, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/natural/5-2, dagre/39/0-1, dagre/39/1-3, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6, dagre/39/5-2.

Selected counterexamples: elk/natural/1-2, elk/39/1-1, elk/39/1-2, elk/39/2-2, elk/39/2-5, elk/39/3-2, elk/39/5-1, elk/39/5-2, elk/39/6-2, dagre/39/2-5, dagre/39/3-3, dagre/39/4-3, dagre/39/4-5, dagre/39/6-2.

## At least one return/free arrow

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-3, elk/natural/4-2, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-3, elk/39/4-2, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/4-4, dagre/natural/4-6, dagre/39/0-1, dagre/39/1-3, dagre/39/4-4, dagre/39/4-6.

Routing exceptions: elk/natural/3-1, elk/natural/4-1, elk/39/3-1, elk/39/4-1, dagre/natural/3-1, dagre/natural/4-1, dagre/natural/5-2, dagre/39/3-1, dagre/39/4-1, dagre/39/5-2.

Selected counterexamples: elk/natural/4-6, elk/39/1-1, elk/39/1-3, elk/39/2-2, elk/39/2-4, elk/39/2-6, elk/39/4-6, elk/39/5-1, dagre/natural/2-4, dagre/39/1-1, dagre/39/2-1, dagre/39/2-3, dagre/39/2-4, dagre/39/2-6, dagre/39/3-3, dagre/39/4-2, dagre/39/4-3, dagre/39/4-5, dagre/39/5-1.

## At least one labelled arrow

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-1, elk/natural/3-3, elk/natural/4-1, elk/natural/4-2, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-1, elk/39/3-3, elk/39/4-1, elk/39/4-2, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/3-1, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/natural/5-2, dagre/39/0-1, dagre/39/1-3, dagre/39/3-1, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6, dagre/39/5-2.

Routing exceptions: none.

Selected counterexamples: elk/natural/1-2, elk/natural/4-6, elk/39/1-1, elk/39/1-2, elk/39/1-3, elk/39/2-2, elk/39/2-4, elk/39/2-5, elk/39/2-6, elk/39/3-2, elk/39/4-6, elk/39/5-1, elk/39/5-2, elk/39/6-1, elk/39/6-2, dagre/natural/2-4, dagre/39/1-1, dagre/39/1-2, dagre/39/2-1, dagre/39/2-3, dagre/39/2-4, dagre/39/2-5, dagre/39/2-6, dagre/39/3-2, dagre/39/3-3, dagre/39/4-2, dagre/39/4-3, dagre/39/4-5, dagre/39/5-1, dagre/39/6-1, dagre/39/6-2.

## At least one endpoint lane change

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-1, elk/natural/4-1, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-1, elk/39/4-1, elk/39/4-4, dagre/natural/0-1, dagre/natural/3-1, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/natural/5-2, dagre/39/0-1, dagre/39/3-1, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6, dagre/39/5-2.

Routing exceptions: elk/natural/3-3, elk/natural/4-2, elk/39/3-3, elk/39/4-2, dagre/natural/1-3, dagre/39/1-3.

Selected counterexamples: elk/natural/4-6, elk/39/1-1, elk/39/2-2, elk/39/2-4, elk/39/2-5, elk/39/2-6, elk/39/3-2, elk/39/4-6, elk/39/5-1, elk/39/5-2, elk/39/6-1, elk/39/6-2, dagre/natural/2-4, dagre/39/1-1, dagre/39/2-1, dagre/39/2-3, dagre/39/2-4, dagre/39/2-5, dagre/39/2-6, dagre/39/3-2, dagre/39/4-3, dagre/39/5-1, dagre/39/6-1, dagre/39/6-2.

## A box has fan-in or fan-out

Routing cases covered: elk/natural/0-1, elk/natural/2-1, elk/natural/2-3, elk/natural/3-1, elk/natural/3-3, elk/natural/4-1, elk/natural/4-2, elk/natural/4-4, elk/39/0-1, elk/39/2-1, elk/39/2-3, elk/39/3-1, elk/39/3-3, elk/39/4-1, elk/39/4-2, elk/39/4-4, dagre/natural/0-1, dagre/natural/1-3, dagre/natural/3-1, dagre/natural/4-1, dagre/natural/4-4, dagre/natural/4-6, dagre/natural/5-2, dagre/39/0-1, dagre/39/1-3, dagre/39/3-1, dagre/39/4-1, dagre/39/4-4, dagre/39/4-6, dagre/39/5-2.

Routing exceptions: none.

Selected counterexamples: elk/natural/1-2, elk/natural/4-6, elk/39/1-1, elk/39/1-2, elk/39/1-3, elk/39/2-2, elk/39/2-4, elk/39/2-5, elk/39/2-6, elk/39/3-2, elk/39/4-6, elk/39/5-1, elk/39/5-2, elk/39/6-1, elk/39/6-2, dagre/natural/2-4, dagre/39/1-1, dagre/39/1-2, dagre/39/2-1, dagre/39/2-3, dagre/39/2-4, dagre/39/2-5, dagre/39/2-6, dagre/39/3-2, dagre/39/3-3, dagre/39/4-2, dagre/39/4-3, dagre/39/4-5, dagre/39/5-1, dagre/39/6-1, dagre/39/6-2.

## Next investigation

Separate pre-spacing crossing cases from spacing-only increases, then locate each opposite-demand intersection relative to its join. A shared opposite demand somewhere in a map does not explain every crossing in that map. Channel widths, endpoint degrees, labels and box movement are retained in the case traces for a local comparison. Endpoint lane changes still need intermediate lane counts.

No routing rule is proposed in this first pass. A code change needs one local rule explaining at least three cases, including the exceptions and successful controls. Broad features that also occur in selected drawings are insufficient by themselves.
