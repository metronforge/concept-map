import type { Budget } from "../math/budget.js";
import type { Model } from "../math/ledger.js";
import type { Resource } from "../math/resource-values.js";
import type { Scope } from "../math/scope.js";
import type { StatedHint } from "../types.js";

export interface PreferredHint {
  readonly path: string;
  readonly kind: StatedHint["kind"];
  readonly mandatory: Model;
  readonly predicate?: Model | Scope;
}

export interface Feasible<T extends object> {
  readonly kind: "feasible";
  readonly scope: Scope;
  readonly candidate: T;
}
export type Feasibility<T extends object> =
  | Feasible<T>
  | {
      readonly kind: "excluded" | "unsupported" | "unresolved";
      readonly scope: Scope;
    };

export interface Ports<T extends object> {
  readonly discard?: (candidate: T) => void;
  readonly feasible: (
    scope: Scope,
    budget: Budget,
    paths: readonly string[],
  ) => Feasibility<T>;
  readonly route: (
    candidate: Feasible<T>,
    budget: Budget,
  ) => {
    readonly kind: "compatible" | "refused" | "timeout";
    readonly scope: Scope;
    readonly candidate: T;
  };
}

export interface Decision {
  readonly path: string;
  readonly kind: "accepted" | "dropped" | "unsupported" | "unresolved";
  readonly reason?: "selection-excluded" | "routing-refused";
}

export interface Stop {
  readonly kind:
    "cancelled" | "closed" | "stale" | "exhausted" | "execution-error";
  readonly resource?: Resource;
}

export type Result<T extends object> = (
  | { readonly kind: "selected"; readonly candidate: Feasible<T> }
  | { readonly kind: "mandatory"; readonly result: Feasibility<T> }
  | {
      readonly kind: "routing";
      readonly result: "refused" | "timeout";
      readonly preference: string | undefined;
    }
  | Stop
) & { readonly decisions: readonly Decision[] };
