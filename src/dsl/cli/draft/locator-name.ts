/** A made-up identifier inside a name differs in every run. */
const uuid = /[:\s_-]*\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi;

export const withoutIds = (text: string) => text.replace(uuid, "") || text;

const words = (name: string) =>
  name
    .replace(/^(?:[a-z]{1,2}|has)-/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[-_\s]+/)
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

function selectorName(selector: string) {
  const text =
    /^text=(.+)$/.exec(selector) ??
    /:(?:has-)?text(?:-is)?\((?:"([^"]+)"|'([^']+)')\)/.exec(selector) ??
    /\[(?:aria-label|title|alt|name|placeholder|data-testid)[*^$~|]?=(?:"([^"]+)"|'([^']+)')\]/.exec(
      selector,
    );
  if (text)
    return text
      .slice(1)
      .find(Boolean)
      ?.replace(/^["']|["']$/g, "");
  const last =
    selector
      .replace(/\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?/g, "")
      .trim()
      .split(/[\s>+~]+/)
      .at(-1) ?? "";
  const names = [...last.matchAll(/[.#]([A-Za-z_][\w-]*)/g)];
  const tag = /^[a-z][\w-]*$/i.exec(last)?.[0] ?? "";
  return words(names.at(-1)?.[1] ?? (tag === "a" ? "link" : tag));
}

function position(locator: string) {
  const nth = /\.nth\((\d+)\)$/.exec(locator);
  if (nth) return ` ${Number(nth[1]) + 1}`;
  return locator.endsWith(".last()") ? " (last)" : "";
}

/** A CSS locator says how to find an element. A reader needs its name. */
export function locatorName(label: string) {
  if (!label.startsWith("locator(")) return withoutIds(label);
  const calls = [...label.matchAll(/locator\((['"])((?:\\.|(?!\1).)*)\1/g)];
  const selector = calls.at(-1)?.[2]?.replace(/\\(.)/g, "$1");
  const name = selector && selectorName(selector);
  return name ? name + position(label) : label;
}
