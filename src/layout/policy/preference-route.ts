import type { Budget } from "../math/budget.js";
import type { Scope } from "../math/scope.js";
import type { Feasible, Ports, Stop } from "./relation-port.js";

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
