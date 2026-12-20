const stretches: Partial<Record<number, CanvasFontStretch>> = {
  50: "ultra-condensed",
  62.5: "extra-condensed",
  75: "condensed",
  87.5: "semi-condensed",
  100: "normal",
  112.5: "semi-expanded",
  125: "expanded",
  150: "extra-expanded",
  200: "ultra-expanded",
};

/** Canvas accepts only keywords, even when CSS computes a percentage. */
export function canvasFontStretch(
  computed: string,
): CanvasFontStretch | undefined {
  if (/^\d+(?:\.\d+)?%$/.test(computed)) return stretches[parseFloat(computed)];
  return Object.values(stretches).find((keyword) => keyword === computed);
}
