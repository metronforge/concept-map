# Bounded internal integer-point search

The typed `nearbyMixedGrid` search supplies independently checked integer-tick
points for all 345 rationally feasible corpus systems (136 base systems and
260 prospective probes, of which 51 are contradictory). Of those 345 starting
points, 340 are already integral and five require nearby search. Every returned
point is identical to the offline reference applied to the same rational seed.
The summary records coverage at 10,000 visited nodes per search. These are
existing mathematical conclusions, not newly feasible systems.

Each coordinate's domain is floor minus one through ceiling plus one around
the supplied rational point. Exact input-row intervals prune partial choices.
The search charges the root and every partial or complete assignment, including
rejected branches. Already integral feasible points consume no search nodes.
An iterative stack avoids recursion limits. The independent checker substitutes
every coordinate into the original inequalities and equalities and requires
integer ticks. It trusts no pruning or search metadata.

Search failure or exhaustion means undecided. Even a rationally feasible system
with no nearby integer solution can have distant integer solutions. The cap
bounds visited assignments, not input processing, arithmetic bit size or wall
time. This search does not prove integer infeasibility, uniqueness or motion.
No layout caller or public export changes, and no rational result is rounded
into a placement. Grid status integration remains open. Earlier evidence,
drawings and acceptance thresholds are unchanged.

```sh
npm run build
npx vitest run test/unit/relations/mixed-grid.test.ts
node scripts/mixed-relations/bounded-grid.mjs /tmp/mixed-bounded-grid-replay
diff docs/evidence/mixed-relations/bounded-grid/summary.json /tmp/mixed-bounded-grid-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

Focused tests cover exact node accounting, signed and big integer coordinates,
empty systems, changed or malformed proof points, rational feasibility without
integer solutions, distant integer solutions and repeated equality terms.
Exhaustive local enumeration provides an independent oracle for 128 small
coupled inputs, including already integral seeds.
