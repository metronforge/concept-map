import {
  ResolvedMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../schema.js";
import { checkResolvedMap } from "./light.js";
import { compareContent } from "./same-content.js";

/** Parse a new, owned value before a host result can be drawn or cached. */
export function acceptResolvedMap(
  input: unknown,
  source?: SourceMap | ResolvedMap,
) {
  const result = ResolvedMapSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues.map(({ path, message }) => {
      const field = path
        .map((k) => (typeof k === "number" ? `[${k}]` : `.${String(k)}`))
        .join("")
        .slice(1);
      return `${field || "$"}: ${message}`;
    });
    throw new Error(issues.join("\n"));
  }
  const errors: string[] = [];
  checkResolvedMap(result.data, errors);
  if (source) compareContent(source, result.data, "", errors);
  if (errors.length) throw new Error(errors.join("\n"));
  return result.data;
}
