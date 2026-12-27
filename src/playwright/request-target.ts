import {
  redactSegment,
  requestTarget as targetSchema,
} from "../schema/playwright-run.js";
import type { RequestTarget } from "../schema/playwright-run.js";

export function pagePath(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return;
  try {
    const url = new URL(raw, "https://example.invalid");
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    const path = url.pathname.replace(/^\/+/g, "/");
    return path.split("/").map(redactSegment).join("/");
  } catch {
    return undefined;
  }
}

export function requestTarget(
  method: string,
  url: string,
  from: RequestTarget["from"],
): RequestTarget | undefined {
  const parsed = targetSchema.safeParse({
    method: method.toUpperCase(),
    path: pagePath(url),
    from,
  });
  return parsed.success ? parsed.data : undefined;
}
