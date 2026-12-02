// Basic current paint guards shared by the read-only export and inventory.
export function currentPaint(css, prefix) {
  const expected = [
    [".map-ui .node rect", "fill", `var(--${prefix}node)`],
    [".map-ui .node rect", "stroke", "var(--c)"],
    [".map-ui .node.cur rect", "stroke", `var(--${prefix}accent)`],
    [
      ".map-ui .node.cur rect",
      "fill",
      `color-mix(in srgb, var(--${prefix}accent) 10%, var(--${prefix}node))`,
    ],
    [".map-ui .edge.cur path", "stroke", `var(--${prefix}accent)`],
    [".map-ui .badge circle", "fill", `var(--${prefix}bg)`],
    [".map-ui .badge circle", "stroke", `var(--${prefix}muted-fg)`],
    [".map-ui .badge text", "fill", `var(--${prefix}fg)`],
    [".map-ui .badge.cur circle", "fill", `var(--${prefix}accent)`],
    [".map-ui .badge.cur circle", "stroke", `var(--${prefix}accent)`],
    [".map-ui .badge.cur text", "fill", `var(--${prefix}bg)`],
  ];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [selector, property, value] of expected) {
    const block = blocks.find(([, selectors]) => selectors.trim() === selector);
    if (block?.[2].match(new RegExp(`${property}:\\s*([^;]+);`))?.[1] !== value)
      throw new Error(`Review current paint: ${selector}: ${property}`);
  }
  const selectors = new Set(expected.map(([selector]) => selector));
  return blocks
    .filter(([, selector]) => selectors.has(selector.trim()))
    .map(([, selector, body]) => `${selector.trim()} {${body}}`)
    .join("\n");
}
