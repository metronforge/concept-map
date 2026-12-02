// Shared guards for the basic node, edge and lane paint inventory.
export function ghostPaint(css, prefix) {
  function declaration(selector, property) {
    const block = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
      ([, selectors]) => selectors.trim() === selector,
    )?.[2];
    const value = block?.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1];
    if (value === undefined)
      throw new Error(`Missing ${selector}: ${property}`);
    return value;
  }

  function opacity(selector) {
    const value = Number(declaration(selector, "opacity"));
    if (!(value > 0 && value < 1))
      throw new Error(`Invalid opacity: ${selector}`);
    return value;
  }

  // Guard the paint assumptions; changed CSS requires reviewing this inventory.
  for (const [selector, property, expected] of [
    [".map-ui .node.ghost rect", "fill", `var(--${prefix}bg)`],
    [".map-ui .node.ghost rect", "stroke", `var(--${prefix}border)`],
    [".map-ui .node text", "fill", `var(--${prefix}fg)`],
    [".map-ui .node text.tag", "fill", `var(--${prefix}muted-fg)`],
    [".map-ui .edge path", "stroke", `var(--${prefix}muted-fg)`],
    [".map-ui .lane.ghost text", "fill", `var(--${prefix}muted-fg)`],
    [".map-ui .lane.ghost rect", "fill", "none"],
    [".map-ui .lane text", "fill", "var(--c)"],
    [
      ".map-ui .lane rect",
      "fill",
      `color-mix(in srgb, var(--c) 6%, var(--${prefix}bg))`,
    ],
  ]) {
    if (declaration(selector, property) !== expected)
      throw new Error(`Review paint assumption: ${selector}: ${property}`);
  }
  return {
    text: opacity(".map-ui .node.ghost text"),
    tag: opacity(".map-ui .node.ghost text.tag"),
    edge: opacity(".map-ui .edge.ghost"),
    lane: opacity(".map-ui .lane.ghost text"),
  };
}
