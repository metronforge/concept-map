import { quote } from "../../print/expressions.js";

export function escapedText(text: string) {
  return text.replace(/[\r\n\u0000-\u001f]/g, (c) =>
    JSON.stringify(c).slice(1, -1),
  );
}

export function dslText(text: string) {
  return quote(escapedText(text));
}

export const capitalized = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

export function readable(text: string) {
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

export function nameStem(label: string, type: string) {
  const stem = readable(label) || type;
  return /^[0-9]/.test(stem) ? type + capitalized(stem) : stem;
}
