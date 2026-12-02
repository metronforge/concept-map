// Guard the isolated token disk, separating outline and decorative glow.
export function tokenPaint(css, prefix) {
  const expected = [
    [".map-ui .token", "fill", `var(--${prefix}accent)`],
    [".map-ui .token", "stroke", `var(--${prefix}bg)`],
    [".map-ui .token", "stroke-width", "2"],
    [".map-ui .token.fail", "fill", "var(--cmap-fail)"],
    [".map-ui .token-glow", "fill", `var(--${prefix}accent)`],
    [".map-ui .token-glow", "opacity", "0.25"],
    [".map-ui .token-glow.fail", "fill", "var(--cmap-fail)"],
  ];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [selector, property, value] of expected) {
    const block = blocks.find(([, selectors]) => selectors.trim() === selector);
    if (
      block?.[2].match(
        new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`),
      )?.[1] !== value
    )
      throw new Error(`Review token paint: ${selector}: ${property}`);
  }
  const selectors = new Set(expected.map(([selector]) => selector));
  return blocks
    .filter(([, selector]) => selectors.has(selector.trim()))
    .map(([, selector, body]) => `${selector.trim()} {${body}}`)
    .join("\n");
}
