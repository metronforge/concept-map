import { escapeHtml } from "./inline.js";

/** Schemes a map link may use; relative URLs, queries and fragments have none. */
const SAFE_SCHEMES = new Set(["http", "https", "mailto"]);

/**
 * The URL policy for links in map content. Browsers drop tab and newline
 * anywhere and strip leading and trailing C0 controls and spaces before
 * reading a scheme, so the check does the same. Absolute URLs must use
 * http, https or mailto; `javascript:`, `data:`, `vbscript:` and every other
 * scheme are refused. The check only reads the text: it fetches nothing.
 */
export function isSafeUrl(url: string): boolean {
  const text = url
    .replace(/[\t\n\r]/g, "")
    .replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, "");
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(text);
  return !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase());
}

/** A link to a safe URL, or its escaped content without a link otherwise. */
export function link(url: string, content: string, attributes = ""): string {
  return isSafeUrl(url)
    ? `<a href="${escapeHtml(url)}"${attributes}>${content}</a>`
    : `<span class="unsafe-link">${content}</span>`;
}
