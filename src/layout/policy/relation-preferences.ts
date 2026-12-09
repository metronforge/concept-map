import type { Budget, StorageLease } from "../math/budget.js";
import { stoppedEdit } from "../math/revision-meter.js";
import type { createRevisionSlot } from "../math/revision-trial.js";
import { requireScope, type Scope } from "../math/scope.js";
import type { StatedHint } from "../types.js";
import { checkRoute } from "./preference-route.js";
import { appendPreference } from "./preference-scope.js";
import type {
  Decision,
  Feasible,
  Feasibility,
  Ports,
  PreferredHint,
  Result,
  Stop,
} from "./relation-port.js";

type Slot = ReturnType<typeof createRevisionSlot>;
type Trial = Extract<ReturnType<Slot["begin"]>, { kind: "allowed" }>["value"];

interface Prefix<T extends object> {
  readonly candidate: Feasible<T>;
  readonly leases: StorageLease[];
  readonly path: string;
}

const relationKinds = new Set<StatedHint["kind"]>([
  "sameRank",
  "relation",
  "align",
  "between",
  "equalSpacing",
]);

function release(leases: readonly StorageLease[]): void {
  for (const lease of leases) lease.release();
}

function candidateFor<T extends object>(
  ports: Ports<T>,
  scope: Scope,
  budget: Budget,
): Feasibility<T> {
  const result = Object.freeze({ ...ports.feasible(scope, budget) });
  if (result.scope !== scope) return { kind: "unresolved", scope };
  return result;
}

function tryHint<T extends object>(
  hint: PreferredHint,
  trial: Trial,
  ports: Ports<T>,
  budget: Budget,
): Prefix<T> | Decision | Stop {
  const attempt = budget.charge({ work: 1 });
  if (attempt.kind !== "allowed") return attempt;
  if (hint.mandatory !== trial.current().model) return { kind: "stale" };
  if (!relationKinds.has(hint.kind) || !hint.predicate)
    return { kind: "unsupported", path: hint.path };
  const leases: StorageLease[] = [];
  let kept = false;
  try {
    const scope = appendPreference(
      trial.current(),
      hint.predicate,
      budget,
      leases,
    );
    if (!scope) return { kind: "unsupported", path: hint.path };
    const staged = trial.selectScope(scope);
    if (staged.kind !== "allowed") return staged;
    const result = candidateFor(ports, scope, budget);
    const status = budget.checkpoint();
    if (status.kind !== "allowed") return status;
    if (result.kind === "feasible") {
      kept = true;
      return { path: hint.path, candidate: result, leases };
    }
    trial.rollback();
    return result.kind === "excluded"
      ? { kind: "dropped", path: hint.path, reason: "selection-excluded" }
      : { kind: result.kind, path: hint.path };
  } finally {
    if (!kept) release(leases);
  }
}

function chooseRoute<T extends object>(
  prefixes: Prefix<T>[],
  base: Feasible<T>,
  trial: Trial,
  ports: Ports<T>,
  budget: Budget,
  decisions: Decision[],
): Result<T> {
  for (;;) {
    const active = prefixes.at(-1);
    const candidate = active?.candidate ?? base;
    const route = checkRoute(candidate, ports, budget);
    if (!("scope" in route)) return { ...route, decisions };
    if (route.kind === "compatible") {
      const publication = trial.publish(candidate.scope);
      return publication.kind === "allowed"
        ? { kind: "selected", candidate, decisions }
        : { ...publication, decisions };
    }
    if (route.kind === "timeout" || !active)
      return {
        kind: "routing",
        result: route.kind,
        preference: active?.path,
        decisions,
      };
    prefixes.pop();
    trial.rollback();
    release(active.leases);
    decisions.push({
      kind: "dropped",
      path: active.path,
      reason: "routing-refused",
    });
  }
}

function prefer<T extends object>(
  trial: Trial,
  preferences: readonly PreferredHint[],
  ports: Ports<T>,
  budget: Budget,
  prefixes: Prefix<T>[],
  decisions: Decision[],
): Result<T> {
  const base = candidateFor(ports, trial.current(), budget);
  const after = budget.checkpoint();
  if (after.kind !== "allowed") return { ...after, decisions };
  if (base.kind !== "feasible")
    return { kind: "mandatory", result: base, decisions };
  for (const hint of preferences) {
    const result = tryHint(hint, trial, ports, budget);
    if ("candidate" in result) {
      prefixes.push(result);
    } else if ("path" in result) {
      decisions.push(result);
    } else return { ...result, decisions };
  }
  const result = chooseRoute(prefixes, base, trial, ports, budget, decisions);
  if (result.kind === "selected") {
    for (const prefix of prefixes)
      decisions.push({ kind: "accepted", path: prefix.path });
    prefixes.pop(); // The selected scope retains its accounted storage.
  }
  return result;
}

/** Apply the stated-relation stage's source order and reverse route drops.
 * The trusted source compiler supplies the complete mandatory revision.
 * Callers provide a fixed ordered batch and immutable candidates. Published
 * selection storage belongs to the invocation until its budget closes. */
export function selectRelationPreferences<T extends object>(
  slot: Slot,
  mandatory: Scope,
  preferences: readonly PreferredHint[],
  ports: Ports<T>,
  budget: Budget,
): Result<T> {
  requireScope(mandatory);
  if (mandatory.branch.kind !== "true" || mandatory.selection.kind !== "true")
    throw new TypeError("Mandatory placement requires an unconditional scope");
  const decisions: Decision[] = [];
  const prefixes: Prefix<T>[] = [];
  let trial: Trial | undefined;
  try {
    const opened = slot.begin(budget);
    if (opened.kind !== "allowed") return { ...opened, decisions };
    trial = opened.value;
    if (trial.current() !== mandatory) return { kind: "stale", decisions };
    return prefer(trial, preferences, ports, budget, prefixes, decisions);
  } catch (error) {
    return {
      ...(stoppedEdit(error) ?? { kind: "execution-error" }),
      decisions,
    };
  } finally {
    trial?.discard();
    for (const prefix of prefixes) release(prefix.leases);
  }
}
