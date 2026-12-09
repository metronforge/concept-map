import type { Budget, StorageLease } from "../math/budget.js";
import type { Control, Resource } from "../math/resource-values.js";

export type UnfinishedShadow =
  | Readonly<{ kind: "unresolved"; reason: "exhausted"; resource: Resource }>
  | Readonly<{
      kind: "unresolved";
      reason: "cancelled" | "closed" | "execution-error";
    }>;

const stops = new WeakMap<object, UnfinishedShadow>();

function stop(reason: UnfinishedShadow): never {
  const key = {};
  stops.set(key, reason);
  throw key;
}

/** Translate only trusted budget calls. Host observers can throw during a poll. */
export function admit<T>(operation: () => Control<T>): T {
  let step: Control<T>;
  try {
    step = operation();
  } catch {
    return stop({ kind: "unresolved", reason: "execution-error" });
  }
  if (step.kind === "allowed") return step.value;
  if (step.kind === "exhausted")
    return stop({
      kind: "unresolved",
      reason: step.kind,
      resource: step.resource,
    });
  return stop({ kind: "unresolved", reason: step.kind });
}

export function interruption(error: unknown): UnfinishedShadow {
  return (
    (typeof error === "object" && error !== null && stops.get(error)) || {
      kind: "unresolved",
      reason: "execution-error",
    }
  );
}

export function storage(budget: Budget) {
  const leases: StorageLease[] = [];
  return Object.freeze({
    reserve: (slots: number) => {
      admit(() => budget.charge({ work: slots }));
      leases.push(admit(() => budget.allocate(slots)));
    },
    release: () => {
      for (const lease of leases) lease.release();
      leases.length = 0;
    },
  });
}

export type ShadowStorage = ReturnType<typeof storage>;
