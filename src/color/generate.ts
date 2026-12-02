import { candidate, lchHex } from "./candidates.js";
import { ColorError } from "./errors.js";
import { parseHex } from "./hex.js";
import { search } from "./search.js";
import { toOklab, toOklch } from "./space.js";
import type { Theme } from "./types.js";

const bases: Record<"light" | "dark", Theme["base"]> = {
  light: {
    bg: "#ffffff",
    node: "#ffffff",
    fg: "#202124",
    mutedFg: "#666666",
    border: "#b4b8be",
  },
  dark: {
    bg: "#17191d",
    node: "#1f2227",
    fg: "#e6e7ea",
    mutedFg: "#a4a8b0",
    border: "#626975",
  },
};

interface ThemeOptions {
  fixed?: Record<string, string>;
  accentHue?: number;
  /** Exact host accent; its measured hue sets the layer exclusion window. */
  accent?: string;
}

function accentColor(options: ThemeOptions, dark: boolean) {
  const rawHue = options.accentHue ?? 255;
  if (!Number.isFinite(rawHue))
    throw new ColorError("Expected a finite accentHue", "accentHue");
  if (options.accent !== undefined) {
    const rgb = parseHex(options.accent, "accent");
    return { hex: options.accent, hue: toOklch(toOklab(rgb))[2] };
  }
  const hue = ((rawHue % 360) + 360) % 360;
  return {
    hex: lchHex(dark ? 0.72 : 0.5, dark ? 0.14 : 0.17, hue, true)!,
    hue,
  };
}

/** Internal generator; public packaging and CSS serialization follow separately. */
export function generateTheme(
  ids: readonly string[],
  mode: "light" | "dark",
  options: ThemeOptions = {},
): Theme {
  const dark = mode === "dark";
  const base = { ...bases[mode] };
  const { hex: accent, hue } = accentColor(options, dark);
  const fixed = ids.map((id) => {
    const hex =
      options.fixed && Object.hasOwn(options.fixed, id)
        ? options.fixed[id]
        : undefined;
    if (hex === undefined) return undefined;
    parseHex(hex, `layers.${id}`);
    return candidate(hex);
  });
  const colors = search(fixed, candidate(accent), hue, dark, [
    parseHex(base.bg, "base.bg"),
    parseHex(base.node, "base.node"),
  ]);
  return {
    base,
    accent,
    layers: Object.fromEntries(ids.map((id, i) => [id, colors[i].hex])),
  };
}
