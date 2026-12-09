# Bounded mutation and metamorphic checks

The reference was accepted main
`782b71ae42d755cb8a265311318d968c88dcc238`, tree
`6388d21fb50b63dd4844f394368a6a7a1c8d8598`. These experiments
seeded one deliberate fault at a time in a disposable copy, using the
existing targeted test files and the pinned Vitest. No source or test
changes entered the candidate. Stryker was not run.

The unmodified baseline passed **23 tests in four files**. After
restoring the three files and checking their bytes against main, the
same baseline passed again. Each deliberate fault was killed by a
semantic assertion in its target test file.

| Seeded fault                                                                                    | Falsified contract and existing test                                                                                                                                                           | Result               |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Allow fewer submitted branch cases than an issued OR has children                               | `proof-logical.test.ts` requires complete coverage. Partial evidence must leave a parent with a surviving branch unexcluded. The mutant returned `checked` where the test required `rejected`. | Killed, two failures |
| Add a known-coordinate contribution to the pivot residual                                       | `singleton.test.ts` derives an exact rational point independently of axis order. The wrong sign returns different exact coordinates.                                                           | Killed, one failure  |
| Treat integral coefficients as sufficient for grid exclusion and omit the nonintegral RHS check | `grid-lattice.test.ts` rejects an all-zero weighted combination. The mutant accepts the trivial equality as an obstruction.                                                                    | Killed, one failure  |

The baseline includes the two existing metamorphic controls in
`multidimensional.test.ts`. The Q² fixture checks coordinate
permutation, valid equality and inequality scaling, group permutation,
and redundant occurrences. Its expectations preserve denotation while
keeping source identity separate. The Q³ fixture distinguishes branch
and selection restrictions on separate coordinates and the original
grid. The lattice test also compares its rank-one half-grid
representation with an independent bounded grid enumeration under a
redundant equality.

Three targeted kills demonstrate sensitivity to these particular
contract faults. They establish no broad mutation score, exhaustive
coverage, or mathematical completeness.

## Reproduce

Run the following from a checkout with the repository's pinned
dependencies available. The temporary copy retains separate logs.
Node.js 24.22.3 ran the recorded checks.

```bash
set -euo pipefail
repo=${1:-.}
root=${TMPDIR:-/tmp}
run=$(mktemp -d "$root/concept-map-z-mutation.XXXXXX")
commit=782b71ae42d755cb8a265311318d968c88dcc238
git -C "$repo" cat-file -e "$commit^{commit}"
deps=$(realpath "$repo/node_modules")
git -C "$repo" archive "$commit" | tar -x -C "$run"
ln -s "$deps" "$run/node_modules"
cd "$run"
printf '%s\n' "$run"
math=test/unit/layout/math
./node_modules/.bin/vitest run --maxWorkers 1 \
  "$math/proof-logical.test.ts" "$math/singleton.test.ts" \
  "$math/grid-lattice.test.ts" "$math/multidimensional.test.ts" \
  > baseline.log 2>&1
mutate() {
  local id=$1 file=$2 from=$3 to=$4 test=$5 rc=0
  cp "$file" saved.ts
  python3 - "$file" "$from" "$to" <<'PY'
from pathlib import Path
import sys
path, before, after = sys.argv[1:]
p = Path(path)
source = p.read_text()
assert source.count(before) == 1, path
p.write_text(source.replace(before, after))
PY
  ./node_modules/.bin/vitest run --maxWorkers 1 "$test" > "$id.log" 2>&1 || rc=$?
  mv saved.ts "$file"
  printf '%s exit=%s\n' "$id" "$rc"
  test "$rc" -eq 1
  grep -E 'FAIL +.*> |AssertionError|Tests .*failed' "$id.log"
}
mutate shorter-cover src/layout/math/proof-logical.ts \
  'count !== location.node.children.length' 'count > location.node.children.length' \
  "$math/proof-logical.test.ts"
mutate pivot-sign src/layout/math/singleton-pivots.ts \
  'add(residual, negate(multiply(coefficient, known)))' 'add(residual, multiply(coefficient, known))' \
  "$math/singleton.test.ts"
mutate integral-obstruction src/layout/math/grid-obstruction.ts \
  'rhs.denominator !== 1n && lhs.every' 'lhs.every' \
  "$math/grid-lattice.test.ts"

./node_modules/.bin/vitest run --maxWorkers 1 \
  "$math/proof-logical.test.ts" "$math/singleton.test.ts" \
  "$math/grid-lattice.test.ts" "$math/multidimensional.test.ts" \
  > restored.log 2>&1
```
