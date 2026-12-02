# Checked integer-grid statuses from source systems

The internal `solveMixedGridSystem` entry combines rational classification and
bounded nearby integer search behind one checked source-system boundary. It
accepts drawing-unit bounds and pins, caller equalities in 1/64 ticks, a row
budget per rational projection, and a visited-node budget per nearby search.
The separate `checkMixedGridSystem` reconstructs source rows and checks proofs
without calling either search.

The result uses three statuses with a stricter grid contract:

- Contradictory: a rational Farkas proof also excludes integer solutions.
  Alternatively, a checked rational singleton with a fractional tick coordinate
  excludes every integer point. This distinct proof form contains the full
  rational determined result; it does not claim rational infeasibility.
  A further proof identifies an original equality whose combined integer
  coefficient gcd does not divide its constant. The checker reconstructs
  that row without trusting a claimed divisor or rational classification.
- Determined: an integer point plus two signed rational fixedness proofs for
  every coordinate proves it is the only solution on the grid too.
- Underdetermined: two distinct feasible integer points prove grid motion.

All 396 existing corpus systems now pass through this single typed boundary:
four determined, 341 underdetermined, and 51 contradictory. Before this pass,
JavaScript callers composed the rational and grid searches separately. These
are existing mathematical conclusions, not newly resolved corpus cases.
`summary.json` records source checks, checks on separately prepared normalized
rows, and profile counts. The 686 integer points (four unique points and two
points per moving system) also pass the offline input-substitution checker.
The 55 rational contradiction and uniqueness proofs remain identical. The
reproduction script fails on any missing or unchecked result.

For motion, reuse an integral rational pair when available. Otherwise find an
integer point near the first seed, then a distinct integer point near the
second seed, falling back to a search near the first integer point. At most
three nearby searches run, each with its own visited-node cap. If these miss,
try the primitive integer direction from the first grid point toward each
rational seed, in both signs: at most four extra candidates. Clear direction
denominators and divide integer coordinates by their common divisor. Every
candidate must pass original-row substitution and integrality checks. These
fixed proposals do not consume nearby-search nodes. Earlier successful pairs
are returned before this fallback, preserving the recorded corpus results.
Eight coprime two-coordinate controls that were undecided now return distant
integer pairs; tests also guard bounded misses and the opposite sign. The
rational projection budget retains its existing per-search meaning. Neither cap bounds
input processing, equality elimination, arithmetic bit size or wall time.

Eight fractional singleton controls that previously returned null now have
checked grid contradiction proofs, without any integer search. Another 64
signed singleton controls agree with direct integer divisibility. Tampering
tests reject absent fixedness, changed source rows, integral singleton proofs
and rationally moving proofs presented as singletons.

When a rationally moving system yields no integer pair, test each original
equality for a divisibility conflict. For example, `2a + 4b = 1` has rational
freedom but no integer solution. Combine repeated variable terms before taking
the gcd; ignore rows with all-zero coefficients in this proof form. Return
earlier successful proofs first. This fallback resolves eight non-singleton
controls that previously returned null, with zero integer search nodes. Another
64 signed controls agree with direct divisibility; tests also cover large
bigints, repeated and cancelled terms, changed rows and invalid indices.
If no single row excludes integer points, use exact Gaussian reduction to
propose combinations of original equalities. Clear the row-transform
denominators to get integer source-row weights. The independent checker sums
these original rows, combining duplicate variable terms, and recomputes the gcd
and constant; it does not run elimination or trust a claimed divisor.
For example, `x + y = 0` and `x - y + 2kz = 1` each have coefficient gcd one,
but their difference gives `2y - 2kz = -1`, excluding every integer point.
This resolves eight further controls with zero integer search nodes; 64 signed
controls also agree with parity, in both input orders. Tests reject changed
rows and malformed weights and preserve exact arithmetic above 2^80.

After reduced rows miss, eliminate each shared variable between each pair of
original equalities. Combine duplicate terms first, then use coprime integer
weights to cancel that variable. The unchanged independent checker reconstructs
each proposal from the original rows. For example, `2x + z = 0`, `2y + z = 1`
now gives the checked difference `2x - 2y = -1`. Eight controls with unequal
shared coefficients previously returned null; all now have checked conflicts
with zero integer search nodes. Signed controls in both source orders also
check feasible cases, and repeated terms and large bigints retain exactness.
Earlier successful proofs return before this fallback.

After pair proposals miss, eliminate all input equalities modulo two, retaining
the source-row subsets with XOR. A row with zero coefficients and odd constant
identifies a subset whose original integer sum has even coefficients and odd
constant. Submit that sum to the unchanged independent gcd checker. For example,
`2x + u + v = 0`, `2y + v + w = 0`, `2z + w + u = 1` now has a checked
contradiction without integer search. Tests cover eight cycles needing three
to seventeen rows, both source orders, signed constants, repeated terms and
large bigints. Even constants have explicit integer solutions and yield no
parity proof; changed rows invalidate the original certificates.
The parity pass uses at most rows times variables elimination steps, operating
on bigint bitsets for coefficients and source subsets. It does not decide
conflicts modulo odd primes, or general integer feasibility. Earlier proofs
return before this fallback, so the recorded corpus summary remains unchanged.

After parity proposals miss, repeat finite-field elimination modulo 3, 5 and 7. Normalize each pivot with its field inverse and carry source-row weights
through every elimination; lift those weights to nonnegative integers and
submit their original-row sum to the unchanged gcd checker. This resolves
12 previously undecided controls (cycles of 3, 5, 7 and 9 rows for each prime)
with zero grid search nodes, in both source orders. Signed constants agree
with divisibility in 51 controls. Further cases check unequal source weights,
nonunit pivots, repeated terms, negative coefficients, large bigints and
changed source rows. Conflicts at other primes and higher prime powers can
remain undecided; tests preserve those misses. Earlier successful proofs
return first. The three passes each use at most rows times variables
elimination steps; each step acts on coefficient and source-weight vectors.
Existing row and node caps do not bound these passes or arithmetic bit size.

This is still a sufficient test, not a complete lattice algorithm.
The pair pass tries at most the number of row pairs times the variable count
proposals; the cost of constructing and checking each proposal also depends on
input size. Existing search caps do not bound this pass or bigint arithmetic.
A search miss proves nothing. The recorded corpus summary remains byte-identical.

Null remains undecided. A rationally moving system may have exactly one grid
point; failed local motion searches prove no uniqueness. A second integer point may also exist beyond all searched
neighborhoods or off the tried seed lines. Tests cover bounded misses, both
budget checks, fractional-pair repair, changed inputs and incomplete or
rational-only proofs. An independent
exhaustive oracle checks 64 small bounded coupled systems.

No layout caller, public export, drawing or acceptance threshold changes.
General integer infeasibility, grid-only uniqueness and placement integration
remain open. Earlier evidence is untouched; no runtime gain is claimed.

```sh
npm run build
npx vitest run test/unit/relations/mixed-grid-system.test.ts test/unit/relations/mixed-grid-line.test.ts test/unit/relations/mixed-grid-singleton.test.ts test/unit/relations/mixed-grid-divisibility.test.ts test/unit/relations/mixed-grid-combination.test.ts test/unit/relations/mixed-grid-parity.test.ts test/unit/relations/mixed-grid-primes.test.ts
node scripts/mixed-relations/bounded-grid-system.mjs /tmp/mixed-grid-system-replay
diff docs/evidence/mixed-relations/bounded-grid-system/summary.json /tmp/mixed-grid-system-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```
