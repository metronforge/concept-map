import type { RunEvent } from "../schema/playwright-run.js";

export interface Target {
  role: string;
  label: string;
}

const quoted = String.raw`(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')`;
/** A pattern of plain words, such as /^Save all$/i, names the element too. */
const pattern = String.raw`\/\^?([\p{L}\p{N} ]+)\$?\/[a-z]*`;
const roleNamed = new RegExp(
  String.raw`^getByRole\(${quoted}(?:,\s*\{\s*name:\s*(?:${quoted}|${pattern}))?`,
  "u",
);
const byLabel = new RegExp(
  String.raw`^getBy(Label|Text|Placeholder|TestId|Title|AltText)\((?:${quoted}|${pattern})`,
  "u",
);
const segment =
  /(?:^|\.)(?=getBy(?:Role|Label|Text|Placeholder|TestId|Title|AltText)\()/;

const unescape = (value: string) => value.replace(/\\([\\'"])/g, "$1");

/** The role of an element found by its label is not known from the locator. */
const labelled = "labelled";

/** The last named part of a chain is what the test acts on. */
export function locatorTarget(locator: string): Target {
  const last = locator.split(segment).at(-1) ?? locator;
  const role = roleNamed.exec(last);
  if (role) {
    const name = role[1] ?? role[2] ?? "element";
    const label = role[3] ?? role[4] ?? role[5] ?? name;
    return { role: name, label: unescape(label).trim() || name };
  }
  const label = byLabel.exec(last);
  if (label)
    return {
      role:
        label[1] === "Placeholder"
          ? "field"
          : label[1] === "Label"
            ? labelled
            : "element",
      label: unescape(label[2] ?? label[3] ?? label[4] ?? "") || locator,
    };
  return { role: "element", label: locator || "Result" };
}

const typing = ["fill", "clear", "type", "select", "attach"];
const ticking = ["check", "uncheck"];

/** An action of the same run can tell what a label belongs to: only a field is
 * filled. Otherwise it stays an element. */
export function settleLabels(events: RunEvent[]): RunEvent[] {
  const roles = new Map<string, string>();
  for (const { action, target } of events) {
    if (!("role" in target) || target.role !== labelled) continue;
    if (typing.includes(action)) roles.set(target.label, "field");
    else if (ticking.includes(action)) roles.set(target.label, "checkbox");
  }
  const settle = (target: Target) =>
    target.role === labelled
      ? { ...target, role: roles.get(target.label) ?? "element" }
      : target;
  return events.map((event) => {
    if (!("role" in event.target)) return event;
    const onto = "onto" in event && event.onto && settle(event.onto);
    return {
      ...event,
      target: settle(event.target),
      ...(onto && { onto }),
    } as RunEvent;
  });
}
