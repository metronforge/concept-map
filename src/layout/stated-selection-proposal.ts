import type { PreferredHint, Result } from "./policy/relation-port.js";
import type { Candidate } from "./stated-preference-candidate.js";
import type { UnsupportedHint } from "./types.js";
import { StatedRelationsError } from "./stated-errors.js";
import { conditionalAxis } from "./relations/stated-conditional.js";
import { acceptWinning } from "./relations/stated-winning.js";
import { correspondsSelectionPremise } from "./difference/correspondence-selection.js";
import { verifySelectionExclusion } from "./relations/stated-source-exclusion.js";
import { solve, type RelationHint } from "./relation-selection.js";
import type { Scope } from "./math/scope.js";
import type { StatedInput } from "./relations/stated-types.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";

export function proposeSelection(
  authority: StatedSourceAuthority,
  scope: Scope,
  input: StatedInput,
  hints: RelationHint[],
) {
  return solve(
    {
      ...input,
      sourceRows: authority.projection(scope),
      requireOriginalExclusion: true,
      acceptWinning: acceptWinning(authority, scope),
      conditionalAxis: conditionalAxis(
        scope,
        authority.budget,
        (occurrence, path) =>
          correspondsSelectionPremise(
            authority.compiled,
            occurrence,
            path,
            authority.budget,
          ),
      ),
      verifySelectionExclusion: (axis, model, proof) =>
        verifySelectionExclusion(
          authority.compiled,
          scope,
          authority.budget,
          axis,
          model,
          proof,
        ),
    },
    hints,
  );
}

export function diagnostics(
  hints: readonly RelationHint[],
  result: Result<Candidate>,
  conflicts: ReadonlyMap<string, readonly string[]>,
): UnsupportedHint[] {
  return result.decisions.flatMap<UnsupportedHint>(({ path, kind, reason }) => {
    const hint = hints.find((hint) => hint.path === path);
    if (!hint || kind === "accepted") return [];
    if (reason === "routing-refused")
      return [
        {
          ...hint,
          reason: "unsupported",
          message: "arrows could not be routed",
          conflicts: conflicts.get(path),
        },
      ];
    if (reason === "selection-excluded")
      return [
        { ...hint, reason: "contradiction", conflicts: conflicts.get(path) },
      ];
    return [{ ...hint, reason: "undecided", conflicts: [] }];
  });
}

export function stopped(
  result: Result<Candidate>,
  required: readonly RelationHint[],
  conflicts: ReadonlyMap<string, readonly string[]>,
): never {
  const route = result.kind === "routing";
  throw new StatedRelationsError({
    status: route ? "routing" : "undecided",
    paths: required.map(({ path }) => path),
    message: route
      ? `arrows could not be routed: ${conflicts.get(result.preference ?? "") ?? []}`
      : "the preference trial did not produce a checked placement",
  });
}

export function preferenceInputs(
  authority: StatedSourceAuthority,
  hints: readonly RelationHint[],
): PreferredHint[] | undefined {
  if (!hints.length) return;
  const entries = authority.selections() ?? [];
  const result: PreferredHint[] = [];
  for (const hint of hints) {
    const entry = entries.find(({ path }) => path === hint.path);

    result.push({
      path: hint.path,
      kind: hint.kind,
      mandatory: authority.compiled.model,
      predicate: entry?.kind === hint.kind ? entry.scope : undefined,
    });
  }
  return result;
}
