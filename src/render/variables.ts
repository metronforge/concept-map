import type { VariableRow, VariableValue } from "../model/variables.js";
import { escapeHtml as esc } from "./inline.js";

export const variableStrings = {
  variables: "Variables",
  previousValue: "Previous value",
  unset: "No value yet",
};

function format(value: VariableValue) {
  return Array.isArray(value)
    ? `[${value.map((item) => JSON.stringify(item)).join(", ")}]`
    : String(value);
}

export function changes(rows: VariableRow[]) {
  return rows
    .filter((row) => row.changed)
    .map((row) => `${row.name} = ${format(row.value!)}`)
    .join(", ");
}

export function cell(
  { value, changed, previous }: VariableRow,
  ui: typeof variableStrings,
) {
  if (value === undefined)
    return `<span role="img" aria-label="${esc(ui.unset)}">–</span>`;
  const text = esc(format(value));
  if (!changed) return text;
  const button =
    previous === undefined
      ? ""
      : ` <button type="button" aria-expanded="false">${esc(ui.previousValue)}</button><span hidden>${esc(format(previous))}</span>`;
  return `<strong>${text}</strong>${button}`;
}

export function table(
  rows: VariableRow[] | undefined,
  ui: typeof variableStrings,
) {
  if (!rows?.length) return "";
  return `<table class="state"><caption>${esc(ui.variables)}</caption><tbody>${rows.map((row) => `<tr data-variable="${esc(row.name)}"${row.changed ? ' class="changed"' : ""}><th scope="row">${esc(row.name)}</th><td>${cell(row, ui)}</td></tr>`).join("")}</tbody></table>`;
}
