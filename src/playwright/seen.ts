import { stripVTControlCharacters } from "node:util";
import type { Check } from "../schema/playwright-run.js";
import { pagePath } from "./request-target.js";

export function checkValue(is: string, value: unknown) {
  if (is === "toHaveURL") value = pagePath(value);
  if (typeof value === "number") value = String(value);
  if (typeof value === "string" && /^[^\r\n]{1,80}$/.test(value)) return value;
}

/** Ignore the author's message and the history of earlier attempts. */
export function seen(check: Check, message: string, text?: boolean) {
  const body = stripVTControlCharacters(message)
    .split(/^(?:Error: )?expect\(/m)
    .slice(1)
    .at(-1)
    ?.split(/^Call log/m)[0];
  if (!body || !/^Timeout: *\d+ms/m.test(body)) return;
  const line = /^Received(?: string)?: *(.+)$/m.exec(body);
  if (!line) {
    if (/^- Expected[a-z ]* +- \d+\r?\n\+ Received[a-z ]* +\+ \d+/m.test(body))
      check.seen = "opposite";
    else if (/^Error: element\(s\) not found$/m.test(body))
      check.seen = "missing";
    return;
  }
  check.seen = "opposite";
  if (!text || check.is.startsWith("toBe")) return;
  try {
    const value = checkValue(check.is, JSON.parse(line[1]!));
    if (value) check.seenText = value;
  } catch {
    // Playwright can truncate or format a value for display.
  }
}
