import {
  ResolvedMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../schema.js";
import { checkResolvedMap } from "./light.js";

const geometry =
  /^(viewBox|measurement|(nodes|frames)\.[^.]+\.box|lanes\.[^.]+\.[xywh]|edges\.[^.]+\.(path|badge)|scenarios\[\d+\]\.repeatBadges\[\d+\]\.at)$/;

function label(value: unknown) {
  return value && typeof value === "object" && "text" in value
    ? value.text
    : value;
}

function compare(a: unknown, b: unknown, path: string, errors: string[]) {
  if (a === b || geometry.test(path)) return;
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
      compare(Reflect.get(a, key), Reflect.get(b, key), at, errors);
    }
    return;
  }
  errors.push(`${path}: layout changed map content`);
}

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
  if (source) compare(source, result.data, "", errors);
  if (errors.length) throw new Error(errors.join("\n"));
  return result.data;
}
