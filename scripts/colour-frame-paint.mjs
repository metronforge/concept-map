// Guard the frame paint formulas shared by the library and read-only book export.
export function framePaint(css, prefix) {
  const expected = [
    [".map-ui .frame rect", "fill", "none"],
    [
      ".map-ui .frame rect",
      "stroke",
      `color-mix(in srgb, var(--cmap-frame) 40%, var(--${prefix}bg))`,
    ],
    [".map-ui .frame text", "fill", `var(--${prefix}muted-fg)`],
    [".map-ui .frame.ghost", "opacity", "0.25"],
  ];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [selector, property, value] of expected) {
    const block = blocks.find(([, selectors]) => selectors.trim() === selector);
    if (block?.[2].match(new RegExp(`${property}:\\s*([^;]+);`))?.[1] !== value)
      throw new Error(`Review frame paint: ${selector}: ${property}`);
  }
  const selectors = new Set(expected.map(([selector]) => selector));
  return blocks
    .filter(([, selector]) => selectors.has(selector.trim()))
    .map(([, selector, body]) => `${selector.trim()} {${body}}`)
    .join("\n");
}
