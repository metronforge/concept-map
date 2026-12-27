import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { lex } from "../../parser/tokens.js";
import { quote } from "../../print/expressions.js";
import { eventKey, eventLabel } from "./events.js";
import { icons } from "./icons.js";

const typeIcons = {
  Test: "test",
  Page: "tab",
  Field: "field",
  Button: "button",
  Element: "check",
  Api: "api",
  Group: undefined,
} as const;

type Entity = keyof typeof typeIcons;
interface Box {
  name: string;
  entity: Entity;
}

export function dslText(text: string) {
  return quote(
    text.replace(/[\r\n\u0000-\u001f]/g, (c) => JSON.stringify(c).slice(1, -1)),
  );
}

const capitalized = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

function readable(text: string) {
  const words =
    text
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z]+|[0-9]+/g) ?? [];
  return words
    .map((word, i) => (i ? capitalized(word) : word))
    .join("")
    .slice(0, 35);
}

export function boxLabel(event: RunEvent, rules: DraftRules) {
  const key = eventKey(event);
  return Object.hasOwn(rules.names ?? {}, key)
    ? rules.names![key]!
    : event.action === "call"
      ? key
      : eventLabel(event);
}

function targetType(event: RunEvent): Entity {
  if (event.action === "call") return "Api";
  if (event.action === "open") return "Page";
  const role = event.target.role;
  if (role === "button") return "Button";
  if (
    ["textbox", "searchbox", "combobox", "spinbutton", "field"].includes(role)
  )
    return "Field";
  return "Element";
}

export class Model {
  private pageLabel = "Page";
  private readonly instances = new Map<string, Box & { label: string }>();
  private readonly names = new Set<string>();
  private readonly operations = new Map<
    string,
    { name: string; declaration: string; group: boolean }
  >();

  private reserve(label: string, type: string) {
    const base = readable(label);
    let stem = base || type;
    if (/^[0-9]/.test(stem)) stem = type + capitalized(stem);
    if (lex(stem).tokens[0]?.kind !== "name" || this.names.has(stem))
      stem += capitalized(type);
    let name = stem;
    for (let i = 2; this.names.has(name); i++) name = stem + i;
    this.names.add(name);
    return name;
  }

  box(entity: Entity, label: string, key = entity + ":" + label): Box {
    const current = this.instances.get(key);
    if (current) return current;
    const name = this.reserve(label, entity.toLowerCase());
    const box = { name, entity, label };
    this.instances.set(key, box);
    return box;
  }

  target(event: RunEvent, rules: DraftRules) {
    const type = targetType(event);
    if (type === "Page") return this.page();
    const key =
      event.action === "call"
        ? `Api:${event.target.method}:${event.target.path}`
        : JSON.stringify(event.target);
    return this.box(type, boxLabel(event, rules), key);
  }

  setPage(label: string) {
    this.pageLabel = label;
  }

  page() {
    return this.box("Page", this.pageLabel, "Page:" + this.pageLabel);
  }

  operation(
    action: string,
    target: Entity,
    actor: Entity,
    call: boolean,
    group = false,
  ) {
    const key = JSON.stringify([action, target, actor, call, group]);
    const known = this.operations.get(key);
    if (known) return known.name;
    const name = this.reserve(action, target.toLowerCase());
    const signature = `op ${name}(target: ${target}) by actor: ${actor}`;
    const declaration =
      signature + (call ? " { outcome ok {} outcome failed {} }" : "");
    this.operations.set(key, { name, declaration, group });
    return name;
  }

  private looks(types: Entity[]) {
    return types.map((type) => {
      const icon = typeIcons[type];
      return icon ? `look ${type} icon ${icon}` : `look ${type} shape box`;
    });
  }

  declarations(): string[] {
    const boxes = [...this.instances.values()];
    const types = [...new Set(boxes.map(({ entity }) => entity))];
    const operations = [...this.operations.values()];
    const usedIcons = types.flatMap((type) => typeIcons[type] ?? []);
    return [
      ...usedIcons.map((icon) => `icon ${icon} ${dslText(icons[icon])}`),
      ...types.map((type) => `entity ${type} {}`),
      ...this.looks(types),
      ...boxes.map(
        ({ name, entity, label }) => `${name}: ${entity} ${dslText(label)}`,
      ),
      ...operations
        .filter(({ group }) => group)
        .map(({ name }) => `arrow ${name} "perform"`),
      ...operations.map(({ declaration }) => declaration),
    ];
  }
}
