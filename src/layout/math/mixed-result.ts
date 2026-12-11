import type { Rational } from "./rational.js";
import type { MixedFarkasWitness } from "./mixed-rows.js";

export type MixedResult =
  | { status: "contradictory"; proof: MixedFarkasWitness }
  | { status: "underdetermined"; values: Rational[][] }
  | { status: "determined"; point: Rational[]; fixed: MixedFarkasWitness[][] };
