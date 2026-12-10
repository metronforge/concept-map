import type { Budget } from "../math/budget.js";
import type { Scope } from "../math/scope.js";
import type { Feasibility, Feasible, Ports, Stop } from "./relation-port.js";

export function checkRoute<T extends object>(
  candidate: Feasible<T>,
  ports: Ports<T>,
  budget: Budget,
): Stop | { kind: "compatible" | "refused" | "timeout"; scope: Scope } {
  const status = budget.charge({ work: 1 });
  if (status.kind !== "allowed") return status;
  const { kind, scope, candidate: routed } = ports.route(candidate, budget);
  if (scope !== candidate.scope || routed !== candidate.candidate)
    return { kind: "stale" };
  const after = budget.checkpoint();
  return after.kind === "allowed" ? { kind, scope } : after;
}

export function candidateFor<T extends object>(
  ports: Ports<T>,
  scope: Scope,
  budget: Budget,
  paths: readonly string[] = [],
): Feasibility<T> {
  const result = Object.freeze({ ...ports.feasible(scope, budget, paths) });
  if (result.scope === scope) return result;
  if (result.kind === "feasible") ports.discard?.(result.candidate);
  return { kind: "unresolved", scope };
}

export function checkpoint<T extends object>(
  ports: Ports<T>,
  budget: Budget,
  result: Feasibility<T>,
) {
  let allowed = false;
  try {
    const status = budget.checkpoint();
    allowed = status.kind === "allowed";
    return status;
  } finally {
    if (!allowed && result.kind === "feasible")
      ports.discard?.(result.candidate);
  }
}
