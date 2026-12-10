import {
  diagnostics,
  proposeSelection,
  stopped,
} from "./stated-selection-proposal.js";
import { statedGrid } from "./stated-grid.js";
import { createRevisionSlot } from "./math/revision-trial.js";
import type { Scope } from "./math/scope.js";
import type { Route } from "./relation-selection.js";
import { selectRelationPreferences } from "./policy/relation-preferences.js";
import type { Ports, PreferredHint } from "./policy/relation-port.js";
import { restore, type RelationHint } from "./relation-selection.js";
import type { StatedInput } from "./relations/stated-types.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutResult } from "./types.js";

import {
  candidateOwner,
  checkedCandidate,
  recordRoute,
  sameBoxes,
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

interface Attempt {
  authority: StatedSourceAuthority;
  input: StatedInput;
  required: RelationHint[];
  preferred: readonly RelationHint[];
  base: ReturnType<typeof restore>;
  grid: ReturnType<typeof statedGrid>;
  conflicts: Map<string, readonly string[]>;
  owner: ReturnType<typeof candidateOwner>;
  unchanged: boolean;
}

function assembleProposal(
  { authority, input, required, preferred }: Attempt,
  scope: Scope,
  paths: readonly string[],
) {
  const selected = paths.map((path) =>
    preferred.find((hint) => hint.path === path)!,
  );
  return proposeSelection(authority, scope, input, [...required, ...selected]);
}

function tryCandidate(attempt: Attempt): Ports<Candidate>["feasible"] {
  const { authority, base, grid, conflicts, owner, unchanged } = attempt;
  return (scope, _budget, paths) => {
    const path = paths.at(-1);
    // The unchanged engine seed already won the mandatory solve. If it
    // survives the stronger scope, no anchor needs release or settlement.
    const lifted =
      path && unchanged ? grid.check(scope, base.boxes) : undefined;
    const proposal =
      path && !lifted ? assembleProposal(attempt, scope, paths) : base;
    if (proposal.status === "branch" && proposal.selectionExcluded) {
      conflicts.set(paths.at(-1)!, proposal.paths);
      return { kind: "excluded", scope };
    }
    if (proposal.status !== "placed") return { kind: "unresolved", scope };
    const candidate = checkedCandidate(
      authority,
      scope,
      proposal.boxes,
      path,
      lifted,
    );
    if (!candidate) return { kind: "unresolved", scope };
    owner.hold(candidate);
    return { kind: "feasible", scope, candidate };
  };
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
  const grid = statedGrid(authority);
  const unchanged = sameBoxes(base.boxes, input.boxes);
  const conflicts = new Map<string, readonly string[]>();
  const routed = new Map<Candidate, LayoutResult>();
  const ports: Ports<Candidate> = {
    feasible: tryCandidate({
      authority,
      input,
      required,
      preferred,
      base,
      grid,
      conflicts,
      owner,
      unchanged,
    }),
    route: recordRoute(route, conflicts, routed),
    discard: owner.discard,
  };
  return {
    ports,
    conflicts,
    routed,
    release() {
      owner.release();
      grid.release();
    },
  };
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
