import type { Formula, Occurrence } from "./formula.js";
import type { Model } from "./ledger.js";
import type { Resource } from "./resource-values.js";
import type { ExpectedProof } from "./proof-context.js";
import type { ExactRational, ExactVector } from "./values.js";

export interface WeightedPremise {
  readonly occurrence: Occurrence;
  readonly weight: ExactRational;
}

export type Evidence =
  | Readonly<{
      kind: "member";
      point: ExactVector;
      premises: readonly Occurrence[];
    }>
  | Readonly<{
      kind: "linear";
      terms: readonly WeightedPremise[];
      alternative?: Formula;
    }>
  | Readonly<{
      kind: "cover";
      group: Model["ledger"]["groups"][number];
      cases: readonly Evidence[];
    }>
  | Readonly<{ kind: "grid-exclusion"; term: WeightedPremise }>
  | Readonly<{
      kind: "grid-only";
      exclusion: Readonly<{ expected: ExpectedProof; evidence: Evidence }>;
      rational: Readonly<{ expected: ExpectedProof; evidence: Evidence }>;
    }>;

export interface CheckedClaim {
  readonly expected: ExpectedProof;
  readonly release: () => boolean;
}

export type Retain = (slots: number) => void;

type Unchecked =
  | Readonly<{ kind: "rejected" }>
  | Readonly<{
      kind: "unresolved";
      reason: "unsupported" | "cancelled" | "closed" | "execution-error";
    }>
  | Readonly<{ kind: "unresolved"; reason: "exhausted"; resource: Resource }>;

export type Verdict =
  | Readonly<{ kind: "checked"; claim: CheckedClaim }>
  | (Unchecked &
      Readonly<{ partial?: CheckedClaim; unfinished?: ExpectedProof }>);
