import type { Val } from "../interpreter.js";

export function formatValue(
  v: Val | undefined,
  labelOf: (ref: string) => string,
): string {
  if (v === undefined) return "unset";
  if (v === null) return "none";
  if (typeof v === "object") {
    if ("enum" in v) return v.enum;
    if ("ref" in v) return labelOf(v.ref);
    if (!v.set.length) return "{ }";
    return `{ ${v.set.map((x) => formatValue(x, labelOf)).join(", ")} }`;
  }
  return String(v);
}
