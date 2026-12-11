import { LayoutError } from "./errors.js";
import type { StatedCertificate } from "./relations/stated-solve.js";

/** Data of a required stated relation that layout could not place. */
export interface StatedRelationsData {
  /** contradiction: a checked certificate in source terms; branch: only the
   * engine's chosen order conflicts; undecided: no result, not a proof;
   * grid: equalities have no solution on the 1/64 grid;
   * routing: placed, but arrows could not be routed. */
  status: "contradiction" | "grid" | "branch" | "undecided" | "routing";
  /** Source paths of the hints and structure involved. */
  paths: readonly string[];
  /** Present only for `contradiction`. */
  certificate?: StatedCertificate;
  /** Present only for `routing`: ids of the arrows that could not be routed. */
  arrows?: readonly string[];
  /** Plain-language summary. */
  message: string;
}
/** Required relations, row, align, between or equal spacing, were not placed. */
export class StatedRelationsError extends LayoutError<
  "stated-relations",
  StatedRelationsData
> {
  constructor(data: StatedRelationsData) {
    super("stated-relations", data, data.message);
    this.name = "StatedRelationsError";
  }
}
/** Recognise a stated-relation failure across package copies. */
export const isStatedRelationsError = (
  value: unknown,
): value is StatedRelationsError =>
  typeof value === "object" &&
  value !== null &&
  "name" in value &&
  "kind" in value &&
  value.name === "StatedRelationsError" &&
  value.kind === "stated-relations";
