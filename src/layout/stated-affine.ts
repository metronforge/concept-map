import { worthAffineAttempt } from "./stated-affine-preflight.js";
import { affineFeasibility } from "./math/affine-feasibility.js";
import {
  reduceAffine,
  rebindAffineSelection,
} from "./math/affine-reduction.js";
import type { AffineView } from "./math/affine-view.js";
import type { Budget } from "./math/budget.js";
import { expectProof } from "./math/proof-context.js";
import { inspectClaim, verify } from "./math/proof.js";
import type { Scope } from "./math/scope.js";
import { optionalBudget } from "./stated-grid-owner.js";
import type { StatedSourceAuthority } from "./stated-authority-types.js";

function pathsIfExcluded(
  scope: Scope,
  view: AffineView,
  budget: Budget,
): readonly string[] | undefined {
  if (!view.complete || !view.kernel.length || view.scope !== scope) return;
  const result = affineFeasibility(view);
  if (result.kind !== "linear-candidate") {
    if (result.kind === "point-candidate") result.release();
    return;
  }
  try {
    const checked = verify(
      expectProof(scope, "empty"),
      { scope, rule: "linear", terms: result.terms },
      budget,
    );
    if (checked.kind !== "checked") return;
    try {
      if (
        checked.claim.expected.scope !== scope ||
        checked.claim.expected.proposition !== "empty" ||
        !inspectClaim(checked.claim)
      )
        return;
      return [
        ...new Set(
          result.terms
            .filter(({ weight }) => weight.numerator !== 0n)
            .map(({ occurrence }) => occurrence.origin.split(":")[0]!),
        ),
      ];
    } finally {
      checked.claim.release();
    }
  } finally {
    result.release();
  }
}

/** Sound optional exclusions of a cumulative selection, never of its base. */
export function statedAffine(authority: StatedSourceAuthority) {
  let budget: Budget | undefined;
  let base: AffineView | undefined;
  const release = () => {
    base?.release();
    budget?.finish();
    base = undefined;
    budget = undefined;
  };
  return {
    release,
    exclude(scope: Scope, path: string) {
      let excluded: readonly string[] | undefined;
      try {
        budget ??= optionalBudget(authority.budget);
        if (!worthAffineAttempt(scope, path, budget)) return;
        if (!base) {
          const reference = reduceAffine(authority.compiled.scope, budget);
          if (reference.kind !== "view") {
            if (reference.kind === "linear-candidate") reference.release();
            return;
          }
          base = reference.view;
        }
        const rebound = rebindAffineSelection(base, scope, budget);
        if (rebound.kind !== "view") return;
        try {
          return (excluded = pathsIfExcluded(scope, rebound.view, budget));
        } finally {
          rebound.view.release();
        }
      } catch {
        return undefined;
      } finally {
        if (!excluded) release();
      }
    },
  };
}
