# Corrected PR-level critical-chain schedule

This model supersedes the [initial planning schedule](schedule.md) as an
execution plan. The independent review established unbuffered optima of
70/54/50 WU for that original grouped model only. Its technical CPM was 50. The [revised input and executable calculation](corrected-reproduce.md)
contain every activity’s original and leveled early/late start/finish,
resource lanes with predecessor, and complete chain and buffer details.

## PR ownership and gates

One row below denotes one independently reviewable main-targeted PR.
The linked [original work packages](inputs.md) retain objectives and
independent acceptance criteria except for the release and scope
clarifications below. PR names are stable IDs, not assigned PR numbers.
A dependency on X means **X.merge** must be observed in main before
starting the dependent implementation. Record accepted squash SHA,
tested candidate SHA, reviewed base and compatibility conditions at each
gate. No future SHA is assumed.

Each PR has four phases. Build or produce evidence, including applicable
implementation-local checks. Run mandatory candidate CI on C after any
explicit specialized qualification. Perform independent review on R.
Finally reserve an author/integration slot and C for base revalidation and
merge preparation. Record separate CI, independent review and author
approval evidence before marking merge complete. Existing CI requirements
and no-hint/size and independent proof gates apply as appropriate. A merge
or rebase which changes the reviewed tree or a relied-on prerequisite
invalidates affected CI/review evidence, requiring rerun and reapproval
before merge even when issue IDs and prior SHA ancestry are intact. The
model reserves one normalized WU of C+A for final revalidation per PR,
with two WU uncertainty; repeated runs or unavailable review trigger
re-estimation. No earlier construction result garners a release edge.

| PR and owning issue | Approved dependencies in main | Scope and additional qualification before merge                                                                                                                                                                                                 | Enablement                         |
| ------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| F #318              | Planning adoption             | Trusted immutable logical ledger, constructors and scope only. Independent duplicate/OR, alias and expected namespace tests.                                                                                                                    | None                               |
| B #162              | Planning adoption             | Compositional deterministic budget, arithmetic/allocations, cancellation interfaces and rollback accounting. Bound stale publication behavior; no worker framework.                                                                             | None                               |
| O #164              | Planning adoption             | Independent exact and source/geometry oracles and fixed supported corpus. Tampered fixture and bounded-domain checks.                                                                                                                           | None                               |
| P #325              | F, B                          | Proof-rule implementation and its independent offline V acceptance in the same PR. V consumes the actual P candidate as a review fixture, not another branch for a dependent PR. Check original expected context and unsupported proof dialect. | Internal only                      |
| T #319              | F, B                          | Atomic insertion/withdrawal and cross-axis rollback. Require independent rebuild parity and spent-work checks.                                                                                                                                  | None                               |
| M #322              | F, B                          | Isolated shared affine/mixed feasibility/classification producer. Reuse existing kernels and check rank, lifts and retained incumbent with independent fixtures. No new conclusive public claims.                                               | None                               |
| L #321              | P, T                          | Cross-axis scope and cover, including #299. Check local failure versus global coverage and translated frame.                                                                                                                                    | None                               |
| K #320              | T                             | Policy adapter preserves approved hint behavior, including #219. Check route refusal, preference drop and rollback. Isolate from L's logical model and shared foundation files.                                                                 | None                               |
| G #324              | T, P                          | Reuse lattice and validate original domain, complete equality-grid representation and edit invalidation.                                                                                                                                        | None                               |
| D #323              | M, P                          | Scoped objective producer and independent bound checker. Compare recomputed primal and dual or equivalent proof and graph cases.                                                                                                                | None                               |
| N #326              | M, B                          | Independent resource and representation measurements; no speculative sparse replacement.                                                                                                                                                        | None                               |
| I0 #318             | L, K                          | One shadow compiler/authority and checked source correspondence. Derive views; legacy outcome remains independently scoped.                                                                                                                     | Shadow only                        |
| E0 #318             | I0, O, P                      | Difference-only graph slice. C0 checks source/domain, proof scope, qualified compatibility, relevant geometry and eager-loading guard. No dependence on grid/LP claim producers.                                                                | This scoped slice only after merge |
| E1 #318             | E0, G, D, N, M                | Mixed/lattice/objective rollout. C1 specialized replay and C2 full independent cross-engine and width regression on the actual enablement candidate. Author approves each claim envelope.                                                       | Qualified slices only after merge  |
| X #322              | E1                            | Retire duplicate paths after reviewed parity and caller inventory. C3 checks final cleanup candidate, closed regressions, package and browser obligations.                                                                                      | Cleanup only after merge           |
| Z #327              | X                             | Exact-main acceptance report, #325 status compatibility, evidence and independent reviewed disposition. No public format change without separate approval.                                                                                      | None; no automatic issue closure   |

The grouped comparator adds release barriers after the foundation group,
the isolated producer group and the integration group. All individual PR
gates still exist; a phase barrier cannot make unmerged L/K available. The
first barrier protects no additional invariant over the per-PR gates:
P, T and M depend on F and B, not O. The second and third barriers delay
independent L/K/G/D and early graph admission respectively. The independent
comparator uses a separate V evidence PR after P and a separate C1 PR
on accepted shadow/G/D/N inputs. It retains C2 on the E1 candidate.
The recommended hybrid attaches V to P and C1 to E1 because those
acceptance checks evaluate the exact candidate in the same PR. It retains
separate CI, review and merge for disjoint PRs. Neither model combines
L, K and I0 or enables any producer from a locally completed dependency.

## Corrected scheduling assumptions and results

WU are **normalized additive relative durations** at reference throughput:
one WU reserves one lane for the same normalized interval, and consecutive
reservations add. Baselines and extra allowances are planning estimates
based on the prior scope comparison, with explicit increments for PR
checks and merge preparation. They are neither ordinal ranks nor calibrated
hours or days. Extra allowances model active rework, repeat checks, proof
replay and integration complexity. Unknown calendar wait, staffing,
interruption and selection of actual test run slots remain outside this
duration model until measured.

I/F/Q/R/A/C retain their previous meanings. Each of F/Q/R/A/C has one
lane. Merge reserves A and C together. Shared S2 also serializes Q, R
and A on one availability lane H. A reviewer doing qualification cannot
simultaneously review another PR in that scenario. The implementation
scheduler uses earliest feasible start, then technical latest start and ID.
The report includes base dependency lower bounds from CPM and resource load,
not the earlier project's proof of optimality.

| Acceptance strategy                                    | Dedicated S1, unbuffered / protected | Dedicated S2 | Dedicated S3 | Shared S2 |
| ------------------------------------------------------ | ------------------------------------ | ------------ | ------------ | --------- |
| Grouped, individually valid merges plus phase releases | 83 / 145                             | 71 / 134     | 70 / 136     | 76 / 142  |
| Independent V and C1 PRs                               | 78 / 142                             | 67 / 137     | 67 / 139     | 74 / 136  |
| Hybrid, same-candidate V and C1                        | 77 / 137                             | 66 / 120     | 66 / 127     | 71 / 130  |

All model variants have technical CPM 66 WU. The hybrid dedicated S2 and
S3 attain that lower bound under modeled durations and resources. Other
results are feasible heuristics with the printed lower bounds; the old
optimality certificate does not transfer. Hybrid S2 uses I 48/132, F
26/66, Q 24/66, R 16/66, A 16/66 and C 44/66 role-WU. Reviewer/CI gates and
the long source/rollout dependency dominate once two I lanes are available.
The shared H stress increases unbuffered S2 from 66 to 71. Extra
implementation capacity alone cannot relieve CI or independent review.

## Buffer interpretation and sensitivity

Compute the half-sum and RSS of extra allowances and choose the larger for
the baseline policy. Compare RSS-only as a less conservative sensitivity,
not a probabilistic claim. Assign every off-chain activity once to its
earliest reachable junction, counting its allowance once. Each disjoint
group has one resource-free reserve node. It waits for its group's
members and feeds every junction reachable through their off-chain
subpaths, including later junctions. Original crossing edges remain.
A later junction waits for both actual predecessors and any applicable
shared reserve signals, and never creates a second reserve from the same
allowance. Check augmented acyclicity and every buffered resource tick.
The project buffer follows completion of the buffered graph and consumes
no staff. Readiness signals for reviewer/author/CI accompany each PR,
especially before the final merge check.

Common code, rebase drift and repeated CI failures correlate rework. RSS
alone does not protect against this. Larger allowances and reserve sizing
are heuristics, not a guaranteed deadline. Changing a representative
chain can shift protected junctions and the buffered controlling chain.
The executable output records original and buffered sequences, group
contributors, sizes/targets and the pre-reserve finish for each printed
tied or near representative. For hybrid S2 the four sampled tied chains
give pre-reserve/project/protected combinations 83/37/120 or 86/38/124;
RSS-only gives 83/14/97 or 86/14/100. The nominal 66 WU chain is unchanged
as a statement about the unbuffered model. Insertion can change which
route controls. Use 120 WU for the stated representative and monitor the
124 WU tied-chain sensitivity. The usual green/yellow/red consumption
thresholds remain below one-third, one-third to below two-thirds, and at
least two-thirds. Replan with changed prerequisites, measured durations or
availability; never weaken the gate to meet a forecast.

## Work release and runner procedure

Select hybrid S2 only if the independent lanes and two disjoint
implementation streams are actually available. Use the shared calculation
or S1 otherwise. F is the first implementation start by earliest start,
technical latest start and ID. After #335 is accepted and in main, F and B
are independent I work with exclusive foundation access on F; O is ready
on the independent oracle lane. The rest is blocked until the named
merges and per-PR gates. In hybrid S2 F/B merge at 7/6, releasing P/T;
O merges at 10. P/T merge at 16/15, permitting L/K. L/K merge at 23/22,
then I0 can start. I0 merges at 30 and releases E0. E0 merges at 38;
qualified G/D/N/M are independently accepted by then. E1 merges at 52,
cleanup X at 61 and report Z at 66. These times are unbuffered WU.

Before invoking the existing runner, a human or orchestration caller
checks the issue body's single current package, explicit owner,
prerequisite accepted main SHAs and authorized lane. For a blocked or
tracking-only issue do not start the runner. If preflight still runs in a
worker, leave STOP with the missing acceptance, no changes and no DONE.
The runner loads title/body, treats DONE as draft-PR readiness, and does
not implement package progression or merge. The package PR targets main,
uses a non-closing issue reference and never closes a multi-stage issue.
The owner advances the body’s current package only after acceptance and
where the next package's gates hold. Verify the existing loop branch
and any DONE/STOP in ignored state are compatible with the package and
current main; keep history and use a clean runner state/branch if stale.
Draft readiness and accepted main availability remain distinct.
