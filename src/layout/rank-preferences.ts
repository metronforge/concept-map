import { prepareSketchMinimum } from "./relations/check-sketch-minimum.js";
import type { LayoutProblem } from "./problem.js";
import type { BindSketch } from "./relations/sketch-program.js";
import type { StorageLease } from "./math/budget.js";
import type { CheckedClaim } from "./math/proof-receipt.js";
import { stoppedEdit } from "./math/revision-meter.js";
import { createRevisionSlot } from "./math/revision-trial.js";
import type { Scope } from "./math/scope.js";
import {
  checkedPoint,
  gridBase,
  rejectRankSelection,
  matchesRankPoint,
} from "./rank-preference-witness.js";
import { proveRankExclusion } from "./rank-source-proof.js";
import { appendPreference } from "./policy/preference-scope.js";
import type { TryRankPreference } from "./same-rank-outcome.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutResult } from "./types.js";

type Trial = Extract<
  ReturnType<ReturnType<typeof createRevisionSlot>["begin"]>,
  { kind: "allowed" }
>["value"];

type BorrowedPrefix = {
  receipt: CheckedClaim;
  leases: StorageLease[];
};

function releasePrefix({ receipt, leases }: BorrowedPrefix) {
  receipt.release();
  for (const lease of leases) lease.release();
}

function provedExclusion(scope: Scope, authority: StatedSourceAuthority) {
  const conflicts = proveRankExclusion(scope, authority.budget);
  return conflicts && { status: "selection-excluded" as const, conflicts };
}

function evaluateRankPreference(
  authority: StatedSourceAuthority,
  scope: Scope,
  propose: Parameters<TryRankPreference>[1],
  leases: StorageLease[],
  prefixes: BorrowedPrefix[],
): ReturnType<TryRankPreference> {
  const candidate = propose();
  if (candidate.status === "contradictory")
    return provedExclusion(scope, authority);
  if (candidate.status !== "determined") return candidate;
  const receipt = checkedPoint(authority, scope, candidate.result);
  if (!receipt) return;
  prefixes.push({ receipt, leases });
  return candidate;
}

function discardRankScope(
  trial: Trial,
  staged: boolean,
  leases: readonly StorageLease[],
) {
  if (staged) trial.rollback();
  for (const lease of leases) lease.release();
}

function attemptPrefix(
  authority: StatedSourceAuthority,
  trial: Trial,
  prefixes: BorrowedPrefix[],
): TryRankPreference {
  const prepared = authority.selections();
  const { budget } = authority;
  return (hint, propose) => {
    if (budget.checkpoint().kind !== "allowed") return;
    const predicate = prepared?.find(({ path }) => path === hint.path)?.scope;
    if (!predicate) return;
    const leases: StorageLease[] = [];
    let kept = false;
    let staged = false;
    try {
      const scope = appendPreference(
        trial.current(),
        predicate,
        budget,
        leases,
      );
      if (!scope || trial.selectScope(scope).kind !== "allowed") return;
      staged = true;
      const accepted = evaluateRankPreference(
        authority,
        scope,
        propose,
        leases,
        prefixes,
      );
      kept = accepted?.status === "determined";
      return accepted;
    } catch (error) {
      if (!stoppedEdit(error)) throw error;
      return;
    } finally {
      if (!kept) discardRankScope(trial, staged, leases);
    }
  };
}

function publishRankPreference(
  authority: StatedSourceAuthority,
  trial: Trial | undefined,
  prefixes: readonly BorrowedPrefix[],
  base: BorrowedPrefix | undefined,
  result: LayoutResult,
  placer: string,
) {
  const selected = prefixes.at(-1) ?? base;
  const current = trial?.current() ?? authority.compiled.scope;
  if (
    !selected ||
    !matchesRankPoint(authority, current, selected.receipt, result)
  )
    return rejectRankSelection(placer);
  if (prefixes.length && trial?.publish(trial.current()).kind !== "allowed")
    return rejectRankSelection(placer);
}

function openRankTrial(
  scope: Scope,
  budget: StatedSourceAuthority["budget"],
  placer: string,
) {
  const opened = createRevisionSlot(scope).begin(budget);
  return opened.kind === "allowed" ? opened.value : rejectRankSelection(placer);
}

function checkRankBase(
  authority: StatedSourceAuthority,
  scope: Scope,
  result: LayoutResult,
  placer: string,
): BorrowedPrefix {
  const receipt = checkedPoint(authority, scope, result);
  return receipt ? { receipt, leases: [] } : rejectRankSelection(placer);
}

function rankObjective(
  authority: StatedSourceAuthority,
  problem: LayoutProblem,
  current: () => Scope,
): BindSketch {
  return (program) =>
    prepareSketchMinimum(authority, problem, { parent: current() }, program);
}

/** A standalone rank attempt routes before accepting each hint. Its checked
 * scope follows that existing policy, including rollback of failed attempts. */
export function beginRankPreferences(
  authority: StatedSourceAuthority,
  placer: string,
  withPreferences = true,
  problem?: LayoutProblem,
) {
  const { budget } = authority;
  const scope = authority.compiled.scope;
  const prefixes: BorrowedPrefix[] = [];
  const storage: StorageLease[] = [];
  let trial: Trial | undefined;
  let apply: TryRankPreference | undefined;
  let base: BorrowedPrefix | undefined;
  return {
    restoreUnselected: scope.model.ledger.groups.length === 0,
    bindObjective:
      problem &&
      rankObjective(authority, problem, () => trial?.current() ?? scope),
    project: gridBase(budget, storage, placer),
    admitBase(result: LayoutResult) {
      base = checkRankBase(authority, scope, result, placer);
      if (!withPreferences) return;
      trial = openRankTrial(scope, budget, placer);
      apply = attemptPrefix(authority, trial, prefixes);
    },
    attempt(...args: Parameters<TryRankPreference>) {
      return apply ? apply(...args) : rejectRankSelection(placer);
    },
    publish(result: LayoutResult) {
      if (scope.model.ledger.groups.length === 0 && !prefixes.length) return;
      publishRankPreference(authority, trial, prefixes, base, result, placer);
    },
    release() {
      for (const prefix of prefixes) releasePrefix(prefix);
      if (base) releasePrefix(base);
      for (const lease of storage) lease.release();
      trial?.discard();
    },
  };
}
