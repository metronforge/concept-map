import type { ResolvedMap } from "../schema.js";
import { parsePath } from "./path-syntax.js";
import { edgeKindReferences } from "./icons.js";
import { tableLimit } from "./table-limit.js";
import { checkReferences } from "./references.js";

function pathProblems(map: ResolvedMap, errors: string[], caps: string[]) {
  for (const [id, edge] of Object.entries(map.edges)) {
    const field = `edges.${id}.path`;
    try {
      const commands = parsePath(edge.path);
      if (commands.length > 1000)
        caps.push(`${field}: more than 1000 commands`);
      for (const { values } of commands)
        if (values.some(outside)) {
          errors.push(`${field}: coordinate outside ±1e9`);
          break;
        }
    } catch (error) {
      errors.push(`${field}: ${String(error)}`);
    }
  }
}

function outside(value: number) {
  return !Number.isFinite(value) || Math.abs(value) > 1e9;
}

// The resolved schema has bounded depth. An SVG path is command data, not text.
function fields(
  value: unknown,
  path: string,
  errors: string[],
  caps: string[],
) {
  if (path === "$schema") return;
  if (typeof value === "number" && outside(value))
    errors.push(`${path}: coordinate outside ±1e9`);
  if (
    typeof value === "string" &&
    value.length > 10000 &&
    !/^edges\.[^.]+\.path$/.test(path)
  )
    caps.push(`${path}: more than 10000 characters`);
  if (value && typeof value === "object")
    for (const [key, child] of Object.entries(value)) {
      const at = Array.isArray(value)
        ? `${path}[${key}]`
        : path
          ? `${path}.${key}`
          : key;
      fields(child, at, errors, caps);
    }
}

/** Typed callers already supply the structure. Never import the JSON parser here. */
export function checkResolvedMap(map: ResolvedMap, issues?: string[]) {
  const errors = issues ?? [];
  try {
    checkReferences(map, true);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
  }
  for (const key of ["nodes", "lanes", "concepts"] as const)
    for (const [id, item] of Object.entries(map[key]))
      if (!Object.hasOwn(map.layers, item.layer))
        errors.push(
          `${key === "concepts" ? `concepts[${id}]` : `${key}.${id}`}.layer: unknown layer “${item.layer}”`,
        );
  const caps: string[] = [];
  edgeKindProblems(map, errors, caps);
  routingProblems(map, errors);
  pathProblems(map, errors, caps);
  fields(map, "", errors, caps);
  const limit = (path: string, count: number, max: number) => {
    if (count > max) caps.push(`${path}: ${count} exceeds ${max}`);
  };
  limit("nodes", Object.keys(map.nodes).length, 500);
  limit("edges", Object.keys(map.edges).length, 2000);
  limit(
    "frames + lanes",
    Object.keys(map.frames).length + Object.keys(map.lanes).length,
    200,
  );
  limit(
    "scenarios",
    map.scenarios.reduce((n, s) => n + s.steps.length, 0),
    5000,
  );
  limit("layout.hints", map.layout?.hints?.length ?? 0, 1000);
  errors.push(...caps);
  if (!issues && errors.length) throw new Error(errors.join("\n"));
}

function edgeKindProblems(map: ResolvedMap, errors: string[], caps: string[]) {
  edgeKindReferences(map, (path, message) =>
    errors.push(path.join(".") + ": " + message),
  );
  const kinds = Object.entries(map.edgeKinds ?? {});
  if (kinds.length > tableLimit)
    caps.push(`edgeKinds: more than ${tableLimit} entries`);
  for (const [id, { label, color, line }] of kinds) {
    if (typeof label !== "string")
      errors.push(`edgeKinds.${id}.label: expected a string`);
    if (color !== undefined && !/^#[0-9a-f]{6}$/i.test(color))
      errors.push(`edgeKinds.${id}.color: expected #rrggbb`);
    if (line !== undefined && !["solid", "dashed", "dotted"].includes(line))
      errors.push(`edgeKinds.${id}.line: expected solid, dashed or dotted`);
  }
}

function routingProblems(map: ResolvedMap, errors: string[]) {
  const routing = map.layout?.routing;
  if (routing !== undefined && routing !== "right-angled")
    errors.push('layout.routing: expected "right-angled"');
}
