// Guard persistent failure overrides separately from transient failnow fills.
export function failurePaint(css, prefix) {
  const expected = [
    [".map-ui .node rect", "fill", `var(--${prefix}node)`],
    [".map-ui .node.ghost rect", "fill", `var(--${prefix}bg)`],
    [".map-ui .node text.tag", "fill", `var(--${prefix}muted-fg)`],
    [".map-ui .node.fail rect", "stroke", "var(--cmap-fail)"],
    [".map-ui .node.fail text:first-of-type", "fill", "var(--cmap-fail)"],
    [".map-ui .node.fail.ghost rect", "stroke", `var(--${prefix}border)`],
    [
      ".map-ui .node.fail.ghost text:first-of-type",
      "fill",
      `var(--${prefix}fg)`,
    ],
  ];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [selector, property, value] of expected) {
    const block = blocks.find(([, selectors]) => selectors.trim() === selector);
    if (block?.[2].match(new RegExp(`${property}:\\s*([^;]+);`))?.[1] !== value)
      throw new Error(`Review failure paint: ${selector}: ${property}`);
  }
  const selectors = new Set(expected.map(([selector]) => selector));
  return blocks
    .filter(([, selector]) => selectors.has(selector.trim()))
    .map(([, selector, body]) => `${selector.trim()} {${body}}`)
    .join("\n");
}
