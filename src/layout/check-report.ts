import type { ResolvedMap, SourceMap } from "../schema.js";
import { LayoutError } from "./errors.js";
import { check as checkDrawing } from "./stages/report.js";
import type { CheckOptions, LayoutReport } from "./stages/report.js";

// These root collections are optional in the JSON input and present after parsing.
const defaultedCollections = [
  "lanes",
  "frames",
  "edges",
  "definitions",
  "code",
  "concepts",
  "callouts",
  "deeper",
] as const satisfies readonly (keyof SourceMap)[];

const stepDefaults = ["show", "edges"];
const hintDefaults: Partial<
  Record<NonNullable<SourceMap["layout"]>["hints"][number]["kind"], string[]>
> = {
  align: ["strength", "anchor"],
  between: ["strength", "at", "axes"],
  relation: ["strength", "exact"],
};
const commonHintDefaults = ["strength"];

function missingField(
  value: Record<string, unknown>,
  fields: readonly string[],
) {
  return fields.find((field) => value?.[field] == null);
}

/** Find a missing default without loading the schemas or parsing a map. */
function missingDefault(source: SourceMap | ResolvedMap): string | undefined {
  const root = missingField(source, defaultedCollections);
  if (root) return root;

  // Reading direction can fall back to the first scenario's step arrays.
  for (const [i, step] of source.scenarios[0].steps.entries()) {
    const field = missingField(step, stepDefaults);
    if (field) return `scenarios[0].steps[${i}].${field}`;
  }

  for (const [i, hint] of (source.layout?.hints ?? []).entries()) {
    const field = missingField(
      hint,
      hintDefaults[hint.kind] ?? commonHintDefaults,
    );
    if (field) return `layout.hints[${i}].${field}`;
  }
}

/** Judge a resolved drawing against a parsed source or resolved map. */
export function check(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options?: CheckOptions,
): LayoutReport {
  const path = missingDefault(source);
  if (path) {
    throw new LayoutError(
      "unparsed-source",
      { path },
      `check(): missing ${path}. Use SourceMapSchema.parse for a source map or ResolvedMapSchema.parse for a resolved map.`,
    );
  }
  return checkDrawing(source, resolved, options);
}
