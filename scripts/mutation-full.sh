#!/usr/bin/env bash
# Run from any directory; keep reusable results outside the checkout.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

npm run build
npx --no-install stryker run scripts/mutation-full.config.mjs
node scripts/mutation-summary.mjs "$HOME/.cache/concept-map-mutation/mutation.json"
