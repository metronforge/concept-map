/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dagreEngine } from "../../layout/dagre.js";
import {
  check,
  describeDefects,
  layout,
  validateReferences,
} from "../../layout/index.js";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../../schema.js";

const SHOWN = 10;

function describeIssues(
  issues: readonly { path: PropertyKey[]; message: string }[],
): string {
  return issues
    .map(({ path, message }) => {
      const field = path
        .map((key) =>
          typeof key === "number" ? `[${key}]` : `.${String(key)}`,
        )
        .join("")
        .replace(/^\./, "");
      return field ? `${field}: ${message}` : message;
    })
    .join("\n");
}

function parseMap(text: string): SourceMap | ResolvedMap {
  const input: unknown = JSON.parse(text);
  const drawn =
    input !== null && typeof input === "object" && "viewBox" in input;
  const result = drawn
    ? ResolvedMapSchema.safeParse(input)
    : SourceMapSchema.safeParse(input);
  if (!result.success) throw new Error(describeIssues(result.error.issues));
  return result.data;
}

async function inspect(file: string): Promise<string> {
  const map = parseMap(readFileSync(file, "utf8"));
  validateReferences(map);
  const report = check(map, await layout(map, dagreEngine));
  if (report.hard) throw new Error(describeDefects(report).join("\n"));
  const count = (items: object, noun: string) => {
    const size = Object.keys(items).length;
    return `${size} ${noun}${size === 1 ? "" : "s"}`;
  };
  return [
    count(map.nodes, "node"),
    count(map.edges, "arrow"),
    count(map.scenarios, "scenario"),
  ].join(", ");
}

/** Check one JSON map: its fields, names and drawing, but not its logic. */
export async function checkMapFile(file: string): Promise<boolean> {
  try {
    console.log(`ok    ${file}: ${await inspect(file)}`);
    return true;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const lines = error.message.split("\n");
    const shown = lines.slice(0, SHOWN);
    if (lines.length > SHOWN) shown.push(`and ${lines.length - SHOWN} more`);
    console.log(`FAIL  ${file}: ${shown.join("\n      ")}`);
    return false;
  }
}
