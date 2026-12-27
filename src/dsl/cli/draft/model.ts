import type { RunEvent } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { quote } from "../../print/expressions.js";
import { eventKey, eventLabel } from "./events.js";
import { icons } from "./icons.js";

const typeIcons = {
  Test: "test",
  Page: "tab",
  Field: "field",
  Button: "button",
  Element: "click",
  Api: "api",
  Group: "check",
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

function readable(text: string) {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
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
  private readonly operations = new Map<string, string>();

  box(entity: Entity, label: string, key = entity + ":" + label): Box {
    const current = this.instances.get(key);
    if (current) return current;
    const stem = `${entity.toLowerCase()}_${readable(label) || "item"}`;
    let name = stem;
    for (let i = 2; this.names.has(name); i++) name = `${stem}_${i}`;
    this.names.add(name);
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

  operation(action: string, target: Box, actor: Box, call: boolean) {
    const key = `${action}:${target.entity}:${actor.entity}:${call}`;
    let operation = this.operations.get(key);
    if (operation) return operation.split("(")[0]!;
    const variants = [...this.operations.keys()].filter((name) =>
      name.startsWith(action + ":"),
    );
    const name = variants.length
      ? `${action}${target.entity}${actor.entity}${call ? "WithStatus" : ""}`
      : action;
    operation = `${name}(target: ${target.entity}) by actor: ${actor.entity}`;
    this.operations.set(
      key,
      operation + (call ? " { outcome ok {} outcome failed {} }" : ""),
    );
    return name;
  }

  declarations(): string[] {
    const boxes = [...this.instances.values()];
    const types = [...new Set(boxes.map(({ entity }) => entity))];
    return [
      ...types.map(
        (type) => `icon ${typeIcons[type]} ${dslText(icons[typeIcons[type]])}`,
      ),
      ...types.map((type) => `entity ${type} {}`),
      ...types.map((type) => `look ${type} icon ${typeIcons[type]}`),
      ...boxes.map(
        ({ name, entity, label }) => `${name}: ${entity} ${dslText(label)}`,
      ),
      ...[...this.operations.values()].map((operation) => "op " + operation),
    ];
  }
}
