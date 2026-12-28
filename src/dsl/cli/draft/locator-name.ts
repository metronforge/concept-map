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

const known = /^(?:aria-label|title|alt|name|placeholder|data-testid)$/;
const attribute =
  /\[\s*([\w:-]+)\s*(?:[*^$~|]?=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]*))[^\]]*)?\]/g;
/** One element of a selector, such as `a.next[href="/x"]`. */
const element =
  /(?:\[(?:"[^"]*"|'[^']*'|[^\]"'])*\]|\((?:"[^"]*"|'[^']*'|\([^)]*\)|[^()"'])*\)|[^\s>+~,[(])+/g;

/** Hosts and queries stay out of the drawing. */
function linkName(address: string) {
  const path = address
    .replace(/^(?:[a-z]+:)?\/\/[^/?#]*/i, "")
    .split(/[?#]/)[0]!;
  if (!/^\/./.test(path)) return "";
  const end = path.split("/").filter(Boolean).at(-1);
  return `link to ${path.length > 40 ? end : path}`;
}

/** `[data-mode="all"]` is "mode all", `[data-index-count]` is "index count". */
function attributeName(name: string, value: string) {
  if (name === "href") return linkName(value);
  const own = /^(?:data|aria)-/.test(name);
  if (!value || value === "true") return own ? words(name.slice(5)) : "";
  const plain = words(value);
  if (/^(?:aria-labelledby|data-role|role|id)$/.test(name)) return plain;
  if (name === "type") return `${plain} input`;
  return `${words(own ? name.slice(5) : name)} ${plain}`;
}

interface Named {
  name: string;
  /** Tells this element from its neighbours: a value or a position. */
  exact: boolean;
  /** The name says what it is, not only which tag it has. */
  own: boolean;
}

function elementName(selector: string): Named {
  const found = [...selector.matchAll(attribute)].map(
    ([, name = "", ...values]) => [name, values.find(Boolean) ?? ""] as const,
  );
  const given = found.find(([name, value]) => known.test(name) && value);
  if (given) return { name: given[1], exact: true, own: true };
  const plain = selector.replace(/\[[^\]]*\]|:[\w-]+(?:\([^)]*\))?/g, "");
  const names = [...plain.matchAll(/[.#]([A-Za-z_][\w-]*)/g)];
  const tag = /^[a-z][\w-]*/i.exec(plain)?.[0] ?? "";
  const data = found.findLast(([name, v]) => name.startsWith("data-") && v);
  const byName = words(names.at(-1)?.[1] ?? "");
  const byAttribute = found
    .map(([name, value]) => attributeName(name, value))
    .filter(Boolean)
    .join(" ");
  return {
    name:
      (byName && data ? `${byName} ${words(data[1])}` : byName) ||
      byAttribute ||
      words(tag === "a" ? "link" : tag),
    exact:
      plain.includes("#") || !!data || (!byName && found.some(([, v]) => v)),
    own: !!byName || (!!byAttribute && found.some(([, v]) => v)),
  };
}

function textName(selector: string) {
  const text =
    /^text=(.+)$/.exec(selector) ??
    /:(?:has-)?text(?:-is)?\((?:"([^"]+)"|'([^']+)')\)/.exec(selector);
  return text
    ?.slice(1)
    .find(Boolean)
    ?.replace(/^["']|["']$/g, "");
}

/** `{ hasText: 'Two frames' }` is "with Two frames". */
function filterName(options: string) {
  const inner = /^\s*has: (locator\(.+\))\s*$/.exec(options)?.[1];
  if (inner) {
    const name = locatorName(inner);
    return name === inner ? "" : ` with ${name}`;
  }
  const text = /^\s*hasText: (?:(['"])(.*)\1|\/\^?([\w -]+)\$?\/)\s*$/.exec(
    options,
  );
  return text ? ` with ${text[2] ?? text[3]}` : "";
}

const string = String.raw`'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"`;
const step = new RegExp(
  String.raw`(?:^|\.)locator\((${string})\)|\.filter\(\{((?:${string}|[^'"{}])*)\}\)|\.nth\(\s*(\d+)\)|\.last\(\)`,
  "g",
);

/** The elements that a locator goes through, from the outer to the inner. */
function elementsOf(label: string) {
  const found: Named[] = [];
  for (const [call, quoted, options, nth] of label.matchAll(step)) {
    if (quoted) {
      const selector = quoted.slice(1, -1).replace(/\\(.)/g, "$1");
      const text = textName(selector);
      if (text) found.push({ name: text, exact: true, own: true });
      else found.push(...(selector.match(element) ?? []).map(elementName));
      continue;
    }
    const last = found.at(-1);
    if (!last?.name) continue;
    const more =
      options === undefined
        ? call === ".last()"
          ? " (last)"
          : ` ${Number(nth) + 1}`
        : filterName(options);
    last.name += more;
    last.exact ||= more !== "";
  }
  return found;
}

/** A CSS locator says how to find an element. A reader needs its name. */
export function locatorName(label: string) {
  if (!label.startsWith("locator(")) return withoutIds(label);
  const elements = elementsOf(label);
  const inner = elements.pop();
  if (!inner?.name) return label;
  const outer = elements.reverse();
  const owner =
    outer.find(({ name, exact }) => name && exact) ??
    (inner.own ? undefined : outer.find(({ name, own }) => name && own));
  return withoutIds(inner.name + (owner ? ` in ${owner.name}` : ""));
}
