# Work-package and dependency inputs

Historical calculation at `a04d737`. Use the [corrected execution model](corrected.md)
for current work release and scheduling. The previous results apply only to
its original activity and barrier assumptions.

One relative work unit (WU) is an ordinal planning increment for a role,
not an hour or day. Base occupancy uses nonpreemptive activity durations.
The lower planning bound is max(1, base−1); the conservative bound is
base+extra. Extra covers plausible active rework, proof dialect or
integration complexity. All absolute-time estimates have insufficient
evidence. An author/review slot is active handling capacity only;
calendar wait, queue downtime and external interruptions are unestimated.
CI/qualification is explicit and shares one lane in each scenario.

I = implementer, F = exclusive shared-foundation edit access (co-allocated
with I), Q = independent oracle/qualification practitioner, R = independent
review slot, A = author approval and integration/merge slot, C = CI and
qualification runner/operator. Capacities Q/R/A/C/F = one each are scenario
assumptions, not named people or measured supply. If one person occupies
multiple roles, add a shared resource and rerun. Existing CI timing and
research reports are evidence of workload breadth, not active labor:
[#301](https://github.com/metronforge/concept-map/pull/301) reports isolated
insertion benchmarks, [#309](https://github.com/metronforge/concept-map/pull/309)
qualifies integer lattice cases, [#308](https://github.com/metronforge/concept-map/pull/308)
establishes the existing simplex kernel, [#314](https://github.com/metronforge/concept-map/pull/314)
cross-engine ratio qualification, and [#328](https://github.com/metronforge/concept-map/pull/328)
limits current browser CI. Prior review iterations and PR age were not
converted into work units. Confidence is low for all durations; foundation,
logic/candidate integration and corpus work carry larger allowances. R/A
occupancy assumes reviews can be completed in the available slot. Model
longer waits by availability calendars or revised durations, not silently
adding people.

Each row is a bounded work package. The artifact and completion columns are
handoff and independent acceptance. Predecessors use typed reasons:
construction/model and proof dependencies, qualification evidence, or
explicit author merge gates. The resource edges are computed separately.
Cross-batch dependency PRs target main only after required predecessors
are accepted there. Parallel draft preparation is allowed only on the
specified isolated interfaces and disjoint files.

| ID  | Issue                              | Roles | WU base/extra | Required predecessors and reason                                                                                             | Artifact and scope                                                                                | Done and independent acceptance                                                                        |
| --- | ---------------------------------- | ----- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| F   | #318                               | I+F   | 4/3           | -                                                                                                                            | Implement neutral owned ledger, scope and trusted constructor in isolation                        | Replay duplicate/OR groups and reject aliasing and invalid occurrence references                       |
| B   | #162                               | I     | 3/3           | -                                                                                                                            | Define and implement compositional budget and cancellation primitives                             | Independent deterministic limits, bit growth and no refund cases                                       |
| O   | #164                               | Q     | 4/3           | -                                                                                                                            | Build independent exact, source geometry and both-engine fixture oracles                          | Tampered cases fail; source versus exact/tolerant oracles disagree only by declared scope              |
| R0  | #318, #162, #164                   | R     | 2/2           | F:review constructor; B:review resource invariants; O:review oracle independence                                             | Review initial foundations                                                                        | Review scope and independent fixtures before foundation merge                                          |
| A0  | #318, #162, #164                   | A     | 1/2           | R0:author merge after independent review                                                                                     | Approve foundation PRs to main                                                                    | Record exact prerequisite merge SHAs and gate outcomes                                                 |
| P   | #325                               | I     | 3/2           | A0:owned revisions and resource contracts in main                                                                            | Build neutral proof contracts and independent member, linear, coverage and scope verifier         | Wrong expected revision/domain and missing cover fail without producer imports                         |
| T   | #319                               | I+F   | 4/3           | A0:constructor and accounting in main                                                                                        | Build atomic group edits, withdrawal and rollback                                                 | Independent rebuild parity, nested checkpoints and no refund                                           |
| M   | #322                               | I     | 5/4           | A0:shared neutral types and budget foundation                                                                                | Construct affine and mixed feasibility/classification providers offline, reusing existing kernels | Independent lifts, nullity, fixedness and retained incumbent                                           |
| V   | #325                               | Q     | 3/2           | P:verify actual deployed proof-rule surface                                                                                  | Qualify trust boundary and basic proof rules offline                                              | Independent hand proofs, tampering and unsupported proof dialects                                      |
| R1  | #319, #322, #325                   | R     | 2/2           | V:proof qualification; T:review transactional consistency; M:review shared mixed producer                                    | Review isolated operations and proof foundations                                                  | No public enablement, no competing owners or producer verification dependency                          |
| A1  | #319, #322, #325                   | A     | 1/2           | R1:merge only qualified prerequisite contracts                                                                               | Approve isolated prerequisite PRs to main                                                         | Record staged main SHAs before integration work                                                        |
| L   | #321, #299                         | I+F   | 4/4           | A1:scope, transactions and proof foundations merged                                                                          | Build logical cross-axis scopes and checked branch coverage                                       | Alternative cover, failed engine branches and translated frames                                        |
| G   | #324                               | I     | 4/3           | A1:transaction and scope interfaces in main                                                                                  | Adapt existing integer lattice and explicit invalidation                                          | Independent lattice completeness, edits and original grid checks                                       |
| D   | #323                               | I     | 3/3           | A1:projected providers and proof contracts in main                                                                           | Implement scoped L1 producer/independent bound checker                                            | Recompute primal and dual evidence and objective against original scope, tamper cases                  |
| N   | #326                               | Q     | 3/2           | A1:actual shared providers available                                                                                         | Qualify graph/implicit views, allocation and coefficient growth                                   | Measure real/synthetic paths at unchanged gates and identify full envelope                             |
| K   | #320, #219                         | I     | 4/4           | A1:ledger and atomic selection effects in main                                                                               | Integrate required-before-preferred policy and preserved hint behavior in isolated adapter        | Both engines and widths, dropped hint identity, routing refusal rollback                               |
| I0  | #318                               | I+F   | 4/3           | L:one logical authority needs branch scopes; K:compile mandatory source without policy leakage                               | Wire one source-to-math shadow path and correspondence                                            | Independent input-to-formula implication, exact geometry and no eager loads                            |
| C1  | #321, #323, #324, #325             | C     | 3/3           | I0:shadow lifecycle candidate exists; G:grid proof dependency; D:objective checker dependency; N:resource envelope available | Run independent qualification on specialized consumers                                            | Evidence for every claimed capability and supported proof dialect                                      |
| R2  | #318, #320, #321, #323, #324, #326 | R     | 2/2           | C1:qualified evidence before admission                                                                                       | Review shadow and niche qualification PRs                                                         | Check public/lazy/lattice proof scope and parity, approve or withhold                                  |
| A2  | #318, #320, #321, #323, #324, #326 | A     | 1/2           | R2:author acceptance after qualified review                                                                                  | Merge shadow and capability slices to main                                                        | Record main prerequisite SHAs and no default switch                                                    |
| E   | #318, #320, #321, #322, #324, #325 | I+F   | 4/4           | A2:qualified foundations and adapters merged                                                                                 | Implement staged production enablement and scoped fallback in a candidate PR                      | One authority per invocation, proof contracts match, rollback demonstrated                             |
| C2  | #164, #219, #275, #299, #327       | C     | 4/4           | E:run against actual enablement candidate                                                                                    | Run full-path regression qualification including width/engine matrix                              | Preserve closed regressions and current public diagnostic and package gates                            |
| R3  | #318, #325, #327                   | R     | 2/2           | C2:exact candidate evidence required                                                                                         | Review production enablement and internal status reporting                                        | Match evidence to reviewed SHA, reject unsupported conclusions                                         |
| A3  | #318, #325, #327                   | A     | 1/2           | R3:authorize qualified slice enablement                                                                                      | Approve and merge rollout PR                                                                      | Record production SHA and independently reviewed rollback route                                        |
| X   | #322, #326                         | I+F   | 3/3           | A3:production parity and caller inventory needed                                                                             | Remove qualified redundant paths only after reviewed rollout                                      | Retained specialist/no-hint behavior, no required fallback lost                                        |
| C3  | #327, #164                         | C     | 3/3           | X:qualify final cleanup candidate                                                                                            | Collect exact-SHA whole-layout, checker, CI and package evidence                                  | Both-engine/width corpora, browser policy reconciliation and no performance claim without measurements |
| R4  | #325, #327                         | R     | 2/2           | C3:review final evidence                                                                                                     | Finish status compatibility and epic acceptance report                                            | Review public changes only if separately approved; enumerate unqualified claims                        |
| A4  | #327                               | A     | 1/2           | R4:final author sign-off                                                                                                     | Approve final evidence and cleanup merge                                                          | Exact reviewed SHA and explicit author disposition; no automatic closure                               |

## Machine-readable inputs

```text
# id|issues|resources|base|extra|predecessors:reason separated by semicolons|objective and artifact|independent acceptance
F|318|I+F|4|3|-|Implement neutral owned ledger, scope and trusted constructor in isolation|Replay duplicate/OR groups and reject aliasing and invalid occurrence references
B|162|I|3|3|-|Define and implement compositional budget and cancellation primitives|Independent deterministic limits, bit growth and no refund cases
O|164|Q|4|3|-|Build independent exact, source geometry and both-engine fixture oracles|Tampered cases fail; source versus exact/tolerant oracles disagree only by declared scope
R0|318,162,164|R|2|2|F:review constructor;B:review resource invariants;O:review oracle independence|Review initial foundations|Review scope and independent fixtures before foundation merge
A0|318,162,164|A|1|2|R0:author merge after independent review|Approve foundation PRs to main|Record exact prerequisite merge SHAs and gate outcomes
P|325|I|3|2|A0:owned revisions and resource contracts in main|Build neutral proof contracts and independent member, linear, coverage and scope verifier|Wrong expected revision/domain and missing cover fail without producer imports
T|319|I+F|4|3|A0:constructor and accounting in main|Build atomic group edits, withdrawal and rollback|Independent rebuild parity, nested checkpoints and no refund
M|322|I|5|4|A0:shared neutral types and budget foundation|Construct affine and mixed feasibility/classification providers offline, reusing existing kernels|Independent lifts, nullity, fixedness and retained incumbent
V|325|Q|3|2|P:verify actual deployed proof-rule surface|Qualify trust boundary and basic proof rules offline|Independent hand proofs, tampering and unsupported proof dialects
R1|319,322,325|R|2|2|V:proof qualification;T:review transactional consistency;M:review shared mixed producer|Review isolated operations and proof foundations|No public enablement, no competing owners or producer verification dependency
A1|319,322,325|A|1|2|R1:merge only qualified prerequisite contracts|Approve isolated prerequisite PRs to main|Record staged main SHAs before integration work
L|321,299|I+F|4|4|A1:scope, transactions and proof foundations merged|Build logical cross-axis scopes and checked branch coverage|Alternative cover, failed engine branches and translated frames
G|324|I|4|3|A1:transaction and scope interfaces in main|Adapt existing integer lattice and explicit invalidation|Independent lattice completeness, edits and original grid checks
D|323|I|3|3|A1:projected providers and proof contracts in main|Implement scoped L1 producer/independent bound checker|Recompute primal and dual evidence and objective against original scope, tamper cases
N|326|Q|3|2|A1:actual shared providers available|Qualify graph/implicit views, allocation and coefficient growth|Measure real/synthetic paths at unchanged gates and identify full envelope
K|320,219|I|4|4|A1:ledger and atomic selection effects in main|Integrate required-before-preferred policy and preserved hint behavior in isolated adapter|Both engines and widths, dropped hint identity, routing refusal rollback
I0|318|I+F|4|3|L:one logical authority needs branch scopes;K:compile mandatory source without policy leakage|Wire one source-to-math shadow path and correspondence|Independent input-to-formula implication, exact geometry and no eager loads
C1|321,323,324,325|C|3|3|I0:shadow lifecycle candidate exists;G:grid proof dependency;D:objective checker dependency;N:resource envelope available|Run independent qualification on specialized consumers|Evidence for every claimed capability and supported proof dialect
R2|318,320,321,323,324,326|R|2|2|C1:qualified evidence before admission|Review shadow and niche qualification PRs|Check public/lazy/lattice proof scope and parity, approve or withhold
A2|318,320,321,323,324,326|A|1|2|R2:author acceptance after qualified review|Merge shadow and capability slices to main|Record main prerequisite SHAs and no default switch
E|318,320,321,322,324,325|I+F|4|4|A2:qualified foundations and adapters merged|Implement staged production enablement and scoped fallback in a candidate PR|One authority per invocation, proof contracts match, rollback demonstrated
C2|164,219,275,299,327|C|4|4|E:run against actual enablement candidate|Run full-path regression qualification including width/engine matrix|Preserve closed regressions and current public diagnostic and package gates
R3|318,325,327|R|2|2|C2:exact candidate evidence required|Review production enablement and internal status reporting|Match evidence to reviewed SHA, reject unsupported conclusions
A3|318,325,327|A|1|2|R3:authorize qualified slice enablement|Approve and merge rollout PR|Record production SHA and independently reviewed rollback route
X|322,326|I+F|3|3|A3:production parity and caller inventory needed|Remove qualified redundant paths only after reviewed rollout|Retained specialist/no-hint behavior, no required fallback lost
C3|327,164|C|3|3|X:qualify final cleanup candidate|Collect exact-SHA whole-layout, checker, CI and package evidence|Both-engine/width corpora, browser policy reconciliation and no performance claim without measurements
R4|325,327|R|2|2|C3:review final evidence|Finish status compatibility and epic acceptance report|Review public changes only if separately approved; enumerate unqualified claims
A4|327|A|1|2|R4:final author sign-off|Approve final evidence and cleanup merge|Exact reviewed SHA and explicit author disposition; no automatic closure
```
