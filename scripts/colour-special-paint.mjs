// Guard isolated status text and the shared 12% special-node fill formulas.
export function specialPaint(css, prefix) {
  const expected = [
    [".map-ui .code pre", "background", `var(--${prefix}bg)`],
    [".map-ui .code .good", "color", "var(--cmap-success)"],
    [".map-ui .code .bad", "color", "var(--cmap-fail)"],
    [".map-ui .node text", "fill", `var(--${prefix}fg)`],
    [".map-ui .node text.tag", "fill", `var(--${prefix}muted-fg)`],
    ...["hl", "oknow", "failnow"].flatMap((state) => {
      const color = state === "failnow" ? "cmap-fail" : `${prefix}accent`;
      return [
        [`.map-ui .node.${state} rect`, "stroke", `var(--${color})`],
        [
          `.map-ui .node.${state} rect`,
          "fill",
          `color-mix(in srgb, var(--${color}) 12%, var(--${prefix}node))`,
        ],
      ];
    }),
    [
      ".map-ui .node[data-callout-active] rect",
      "stroke",
      `var(--${prefix}accent)`,
    ],
    [
      ".map-ui .node[data-callout-active] rect",
      "fill",
      `color-mix(in srgb, var(--${prefix}accent) 12%, var(--${prefix}node))`,
    ],
  ];
  const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const [selector, property, value] of expected) {
    const block = blocks.find(([, selectors]) => selectors.trim() === selector);
    if (block?.[2].match(new RegExp(`${property}:\\s*([^;]+);`))?.[1] !== value)
      throw new Error(`Review special paint: ${selector}: ${property}`);
  }
  const selectors = new Set(expected.map(([selector]) => selector));
  return blocks
    .filter(([, selector]) => selectors.has(selector.trim()))
    .map(([, selector, body]) => `${selector.trim()} {${body}}`)
    .join("\n");
}
