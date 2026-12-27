const quoted = String.raw`(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')`;
const roleNamed = new RegExp(
  String.raw`^getByRole\(${quoted}(?:,\s*\{\s*name:\s*${quoted})?`,
);
const byLabel = new RegExp(
  String.raw`^getBy(Label|Text|Placeholder|TestId|Title|AltText)\(${quoted}`,
);

function unescape(value: string): string {
  return value.replace(/\\([\\'"])/g, "$1");
}

export function locatorTarget(locator: string) {
  const role = roleNamed.exec(locator);
  if (role) {
    const name = role[1] ?? role[2] ?? "element";
    return { role: name, label: unescape(role[3] ?? role[4] ?? name) || name };
  }
  const label = byLabel.exec(locator);
  if (label)
    return {
      role:
        label[1] === "Label" || label[1] === "Placeholder"
          ? "field"
          : "element",
      label: unescape(label[2] ?? label[3] ?? "") || locator,
    };
  return { role: "element", label: locator || "Result" };
}
