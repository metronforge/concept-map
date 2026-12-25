import type { ResolvedMap, SourceMap } from "../schema.js";
import { parsePath } from "./path-syntax.js";

// A drawing of a map the player already holds. It needs no JSON parser:
// content equal to the checked map keeps its references valid.
const geometry =
  /^(viewBox|measurement|(nodes|frames)\.[^.]+\.box|lanes\.[^.]+\.[xywh]|edges\.[^.]+\.(path|badge)|scenarios\[\d+\]\.repeatBadges\[\d+\]\.at)$/;

function label(value: unknown) {
  return value && typeof value === "object" && "text" in value
    ? value.text
    : value;
}

export function compareContent(
  a: unknown,
  b: unknown,
  path: string,
  errors: string[],
) {
  if (a === b || path === "$schema" || geometry.test(path)) return;
  if (/^edges\.[^.]+\.label$/.test(path)) {
    if (label(a) === label(b)) return;
    if (a !== undefined && b !== undefined) path += ".text";
  } else if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) {
      const at = Array.isArray(a)
        ? `${path}[${key}]`
        : path
          ? `${path}.${key}`
          : key;
      compareContent(Reflect.get(a, key), Reflect.get(b, key), at, errors);
    }
    return;
  }
  errors.push(`${path}: layout changed map content`);
}

/** Throw unless only geometry differs from `source` and every path parses. */
export function sameContent(
  candidate: ResolvedMap,
  source: SourceMap | ResolvedMap,
): ResolvedMap {
  const errors: string[] = [];
  compareContent(source, candidate, "", errors);
  for (const [id, edge] of Object.entries(candidate.edges ?? {}))
    try {
      parsePath(edge.path);
    } catch (error) {
      errors.push(`edges.${id}.path: ${String(error)}`);
    }
  if (errors.length) throw new Error(errors.join("\n"));
  return candidate;
}
