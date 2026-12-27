import { readFileSync } from "node:fs";
import type { $ZodType, output } from "zod/v4/core";
import { safeParse } from "zod/mini";

export function readJson<T extends $ZodType>(
  file: string,
  schema: T,
  kind: string,
): output<T> {
  const source = readFileSync(file, "utf8");
  let input: unknown;
  try {
    input = JSON.parse(source);
  } catch {
    throw new Error(`${file}: invalid JSON`);
  }
  const result = safeParse(schema, input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.map(String).join(".") || "(root)";
    throw new Error(`${file}: invalid ${kind} at ${field}`);
  }
  return result.data;
}
