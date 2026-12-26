import type { Assignment } from "../ast.js";
import { Fault } from "./values.js";

/** Assignments that count together: each property gets at most one value. */
export type Group = "start" | "step";

/** What an assignment sets, and the assignment as the author wrote it. */
export interface Planned {
  readonly ref: string;
  readonly property: string;
  readonly from: Assignment;
}

/**
 * Two values for one property leave no trace of the first, so even equal
 * ones are refused. Start points at the second line; an operation leaves the
 * position to its step.
 */
export function checkSingleValues(
  planned: readonly Planned[],
  group: Group,
): void {
  const first = new Map<string, string>();
  for (const { ref, property, from } of planned) {
    const name = `${ref}.${property}`;
    const written = from.target.join(".");
    const other = first.get(name);
    if (other !== undefined) {
      const paths = [...new Set([other, written])].join(" and ");
      throw new Fault(
        "double-assignment",
        `${name} is set twice in one ${group}${paths === name ? "" : ` (${paths})`}`,
        "keep one value",
        group === "start" ? from.span : undefined,
      );
    }
    first.set(name, written);
  }
}
