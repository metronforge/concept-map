import type { $ZodIssue } from "zod/v4/core";
import type { ResolvedMap, SourceMap } from "../../schema.js";
import { icons, kindReferences } from "../../schema/icons.js";
import { checkReferences } from "../../schema/references.js";
import type { ErrorCode } from "../error-codes.js";
import { DslError } from "../errors.js";
import { suggest } from "../suggestions.js";

export type MapDiagnostic = DslError<"model", { path?: string; span?: never }>;

export function mapError(
  code: ErrorCode,
  message: string,
  path?: string,
  fix?: string,
): MapDiagnostic {
  return new DslError("model", { path }, message, { code, fix });
}

const fieldPath = (path: readonly PropertyKey[]) =>
  path
    .map((key) => (typeof key === "number" ? `[${key}]` : `.${String(key)}`))
    .join("")
    .replace(/^\./, "");

const subfield = (path: string, key: string) => (path ? `${path}.${key}` : key);

function schemaMessage(issue: $ZodIssue): string {
  if (issue.code === "invalid_type" && issue.input === undefined)
    return "is required";
  if (
    issue.code === "invalid_format" &&
    issue.format === "regex" &&
    issue.pattern?.includes("A-Za-z")
  ) {
    const id =
      "start with a letter and use only letters, digits, hyphens or underscores";
    return issue.pattern.includes("\\.")
      ? `each part of the dotted name must ${id}`
      : `must ${id}`;
  }
  return issue.message;
}

function layerDiagnostic(
  issue: $ZodIssue,
  path: string,
  input: unknown,
): MapDiagnostic | undefined {
  if (issue.code !== "custom" || issue.path.at(-1) !== "layer") return;
  const match = /^Unknown layer: (.+)$/.exec(issue.message);
  if (!match) return;
  const layers =
    input && typeof input === "object" && "layers" in input
      ? input.layers
      : undefined;
  const ids =
    layers && typeof layers === "object" && !Array.isArray(layers)
      ? Object.keys(layers)
      : [];
  return mapError(
    "invalid-reference",
    issue.message,
    path,
    suggest(match[1]!, ids),
  );
}

export function schemaDiagnostics(
  issues: readonly $ZodIssue[],
  input: unknown,
): MapDiagnostic[] {
  return issues.flatMap((issue) => {
    const path = fieldPath(issue.path);
    if (issue.code === "unrecognized_keys")
      return issue.keys.map((key) =>
        mapError(
          "unknown-field",
          `unknown field ${JSON.stringify(key)}`,
          subfield(path, key),
        ),
      );
    if (issue.code === "invalid_key")
      return schemaDiagnostics(
        issue.issues.map((nested) => ({
          ...nested,
          path: [...issue.path, ...nested.path],
        })),
        input,
      );
    return [
      layerDiagnostic(issue, path, input) ??
        mapError("invalid-map", schemaMessage(issue), path),
    ];
  });
}

function referenceScenario(map: SourceMap | ResolvedMap, path: string) {
  const index = /^scenarios\[(\d+)\]/.exec(path);
  const concept = /^concepts\[(\d+)\]\.items\[(\d+)\]/.exec(path);
  const step =
    concept &&
    map.concepts[Number(concept[1])]?.items[Number(concept[2])]?.step;
  return index
    ? map.scenarios[Number(index[1])]
    : step
      ? map.scenarios.find(
          ({ id }) =>
            id ===
            (step.scenario ?? map.conceptScenario ?? map.scenarios[0].id),
        )
      : undefined;
}

function candidates(
  map: SourceMap | ResolvedMap,
  path: string,
  kind: string,
): string[] {
  const scenario = referenceScenario(map, path);
  switch (kind) {
    case "node":
      return [
        ...Object.keys(map.nodes),
        ...(/^edges\..+\.(from|to)$/.test(path) ? Object.keys(map.frames) : []),
      ];
    case "step":
      return scenario?.steps.map(({ id }) => id) ?? [];
    case "scenario":
      return map.scenarios.map(({ id }) => id);
    case "variable":
      return scenario?.variables ?? [];
    case "edge":
      return Object.keys(map.edges);
    case "lane":
      return Object.keys(map.lanes);
    case "definition":
      return Object.keys(map.definitions);
    case "code":
      return Object.keys(map.code);
    case "icon":
      return [...Object.keys(map.icons ?? {}), ...Object.keys(icons)];
    case "kind":
      return Object.keys(
        (path.startsWith("edges.") ? map.edgeKinds : map.kinds) ?? {},
      );
    default:
      return [];
  }
}

function referenceDiagnostic(
  map: SourceMap | ResolvedMap,
  message: string,
  path?: string,
): MapDiagnostic {
  const missing = /^unknown (\w+) “(.+?)”$|^Unknown (kind|icon): (.+)$/.exec(
    message,
  );
  const fix =
    missing && path
      ? suggest(
          missing[2] ?? missing[4]!,
          candidates(map, path, missing[1] ?? missing[3]!),
        )
      : undefined;
  return mapError("invalid-reference", message, path, fix);
}

export function referenceDiagnostics(
  map: SourceMap | ResolvedMap,
): MapDiagnostic[] {
  const errors: MapDiagnostic[] = [];
  kindReferences(map, (path, message) =>
    errors.push(referenceDiagnostic(map, message, path.join("."))),
  );
  try {
    checkReferences(map, true);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    for (const line of error.message.split("\n")) {
      const split = /^([\w\[\].-]+): (.+)$/.exec(line);
      errors.push(referenceDiagnostic(map, split?.[2] ?? line, split?.[1]));
    }
  }
  return errors;
}
