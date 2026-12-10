import { createRevisionSlot } from "./math/revision-trial.js";
import type { Scope } from "./math/scope.js";
import type { Route } from "./relation-selection.js";
import { selectRelationPreferences } from "./policy/relation-preferences.js";
import type { Ports, PreferredHint, Result } from "./policy/relation-port.js";
import { restore, solve, type RelationHint } from "./relation-selection.js";
import { conditionalAxis } from "./relations/stated-conditional.js";
import { acceptWinning } from "./relations/stated-winning.js";
import { correspondsSelectionPremise } from "./difference/correspondence-selection.js";
import { verifySelectionExclusion } from "./relations/stated-source-exclusion.js";
import type { StatedInput } from "./relations/stated-types.js";
import { StatedRelationsError } from "./stated-errors.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";

import {
  candidateOwner,
  checkedCandidate,
  recordRoute,
  type Candidate,
} from "./stated-preference-candidate.js";

function preferenceInputs(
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

function diagnostics(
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

function stopped(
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

function proposeSelection(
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

function transactionPorts(
  authority: StatedSourceAuthority,
  input: StatedInput,
  required: RelationHint[],
  preferred: readonly RelationHint[],
  route: Route,
) {
  const base = restore(input, required);
  const owner = candidateOwner();
  const conflicts = new Map<string, readonly string[]>();
  const routed = new Map<Candidate, LayoutResult>();
  const ports: Ports<Candidate> = {
    feasible(scope, _budget, paths) {
      const selected = paths.map((path) =>
        preferred.find((hint) => hint.path === path)!,
      );
      const proposal = paths.length
        ? proposeSelection(authority, scope, input, [...required, ...selected])
        : base;
      if (proposal.status === "branch" && proposal.selectionExcluded) {
        conflicts.set(paths.at(-1)!, proposal.paths);
        return { kind: "excluded", scope };
      }
      if (proposal.status !== "placed") return { kind: "unresolved", scope };
      const candidate = checkedCandidate(
        authority,
        scope,
        proposal.boxes,
        paths.at(-1),
      );
      if (!candidate) return { kind: "unresolved", scope };
      owner.hold(candidate);
      return { kind: "feasible", scope, candidate };
    },
    route: recordRoute(route, conflicts, routed),
    discard: owner.discard,
  };
  return { ports, conflicts, routed, release: owner.release };
}

/** Apply source-ordered preference trials against one live measured ledger.
 * The legacy solver proposes points. Only independently checked points route
 * or publish, and rejected candidates cannot establish mathematical exclusion. */
export function selectMeasuredPreferences(
  authority: StatedSourceAuthority,
  input: StatedInput,
  hints: readonly RelationHint[],
  route: Route,
) {
  const preferred = hints.filter(({ strength }) => strength === "preferred");
  const predicates = preferenceInputs(authority, preferred);
  if (!predicates) return;
  const required = hints.filter(({ strength }) => strength === "required");
  const state = transactionPorts(authority, input, required, preferred, route);
  const scope = authority.compiled.scope;
  try {
    const result = selectRelationPreferences(
      createRevisionSlot(scope),
      scope,
      predicates,
      state.ports,
      authority.budget,
    );
    if (result.kind !== "selected")
      return stopped(result, required, state.conflicts);
    return {
      result: state.routed.get(result.candidate.candidate)!,
      unsupported: diagnostics(preferred, result, state.conflicts),
    };
  } finally {
    state.release();
  }
}
